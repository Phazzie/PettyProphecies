# Run the rebuilt production app against an isolated local MongoDB database.
import contextlib
import os
import secrets
import shutil
import socket
import subprocess as sp
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

if not __debug__:
    raise RuntimeError("Run without -O so assertions remain enabled.")


@contextlib.contextmanager
def server(args, log, env=None, cwd=None):
    with open(log, "w") as f:
        p = sp.Popen(args, stdout=f, stderr=sp.STDOUT, env=env, cwd=cwd)
        try:
            yield p
        finally:
            p.terminate()
            try:
                p.wait(10)
            except sp.TimeoutExpired:
                p.kill()
                p.wait()


def ready(port, p):
    for _ in range(200):
        if p.poll() is not None:
            raise RuntimeError("Server exited")
        try:
            with socket.create_connection(("127.0.0.1", port), 0.25):
                return
        except OSError:
            time.sleep(0.12)
    raise RuntimeError("Server did not start")


# Refuse an existing listener instead of accidentally contacting an unrelated service.
for port in (28241, 3193):
    with socket.socket() as available:
        available.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        available.bind(("127.0.0.1", port))

# Mirror the Docker image, including static assets that Next leaves outside standalone.
app = Path(os.environ.get("PETTY_BUILD", ".")).resolve()
bundle = app / ".next/standalone"
if not (bundle / "server.js").is_file():
    raise RuntimeError("Build the application with npm run build first.")
for src, dest in [
    (app / "public", bundle / "public"),
    (app / ".next/static", bundle / ".next/static"),
]:
    shutil.copytree(src, dest, dirs_exist_ok=True)

with tempfile.TemporaryDirectory() as db, server(
    [
        os.environ.get("MONGOD_BIN", "mongod"),
        "--dbpath",
        db,
        "--port",
        "28241",
        "--nounixsocket",
        "--bind_ip",
        "127.0.0.1",
        "--quiet",
    ],
    Path(db) / "mongo.log",
) as mongo:
    ready(28241, mongo)
    env = dict(
        os.environ,
        MONGODB_URI="mongodb://127.0.0.1:28241/trial",
        JWT_SECRET=secrets.token_hex(40),
        CSRF_SECRET=secrets.token_hex(40),
        NODE_ENV="production",
        PORT="3193",
        HOSTNAME="127.0.0.1",
        NEXT_TELEMETRY_DISABLED="1",
    )
    env["RESEND_API_KEY"] = ""
    with server(
        ["node", "server.js"],
        Path(db) / "petty-server.log",
        env,
        bundle,
    ) as web:
        ready(3193, web)
        with sync_playwright() as pw:
            b = pw.chromium.launch(
                executable_path=os.environ.get("CHROMIUM_BIN"), headless=True
            )
            ctx = b.new_context(base_url="http://127.0.0.1:3193")
            page = ctx.new_page()
            page.set_default_timeout(20000)
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on(
                "response",
                lambda r: (
                    print(
                        "browser", r.request.method, r.status, r.url.split("/api/")[-1]
                    )
                    if "/api/" in r.url
                    else None
                ),
            )
            email = "reader@example.test"
            password = "Test!2Ab" + secrets.token_hex(8)
            try:
                page.goto("/", wait_until="networkidle")
                registration = page.locator("form").filter(
                    has=page.locator("[name=username]")
                )
                for name, value in [
                    ("username", "readertrial"),
                    ("email", email),
                    ("password", password),
                    ("confirmPassword", password),
                ]:
                    registration.locator("[name=" + name + "]").fill(value)
                with page.expect_response("**/api/auth/register") as reg:
                    registration.locator("button[type=submit]").click()
                assert reg.value.status == 201, reg.value.status
                form = (
                    page.locator("form").filter(has=page.locator("[name=email]")).first
                )
                form.locator("[name=email]").fill(email)
                form.locator("[name=password]").fill(password)
                with page.expect_response("**/api/auth/login") as response:
                    form.locator("button[type=submit]").click()
                assert response.value.status == 200
                page.locator("select").first.wait_for()
                page.wait_for_load_state("networkidle")
                spreads = page.locator("select option").all_text_contents()[1:]
                assert len(spreads) == 6, spreads
                readings = {}
                for i, spread in enumerate(spreads):
                    page.locator("select").first.select_option(label=spread)
                    with page.expect_response("**/api/tarot-reading") as post:
                        page.locator("form button[type=submit]").first.click()
                    assert post.value.status == 200, post.value.text()[:150]
                    result = post.value.json()
                    assert (
                        len(result["reading"]) == 5
                        and result["interpretation"]
                        and result["readingId"]
                    )
                    expect(
                        page.get_by_text(
                            "Your Passive-Aggressive Tarot Reading", exact=True
                        )
                    ).to_be_visible()
                    assert result["readingId"] not in readings
                    readings[result["readingId"]] = (spread, result["interpretation"])
                    if i == 0:
                        with page.expect_response("**/api/tarot-reading") as put:
                            page.get_by_role("button", name="Rate 4 stars").click()
                        assert put.value.status == 200, put.value.text()[:120]
                        assert put.value.json()["reading"]["rating"] == 4
                        first = result
                    if i == 1:
                        expect(
                            page.get_by_role("button", name="Rate 4 stars")
                        ).to_have_attribute("aria-pressed", "false")
                with page.expect_response("**/api/user/readings*") as recorded:
                    page.get_by_role("button", name="Past Readings").click()
                expect(page.get_by_text(spreads[0], exact=True).first).to_be_visible()
                history = recorded.value.json()
                assert history["totalReadings"] == 6
                assert {
                    saved["_id"]: (saved["spreadName"], saved["interpretation"])
                    for saved in history["readings"]
                } == readings
                firstSaved = next(
                    r for r in history["readings"] if r["_id"] == first["readingId"]
                )
                assert (
                    firstSaved["rating"] == 4
                    and firstSaved["interpretation"] == first["interpretation"]
                )
                print(
                    "PASS all six spreads, distinct records, four-star rating and matching history"
                )
                page.reload(wait_until="networkidle")
                expect(page.get_by_role("button", name="Logout")).to_be_visible()
                page.get_by_role("button", name="Logout").click()
                expect(page.locator("input[name=email]").first).to_be_visible()
                assert (
                    page.evaluate(
                        "async () => (await fetch('/api/user/readings')).status"
                    )
                    == 401
                )
                assert not errors, errors
                print(
                    "PASS session restored and logged out, anonymous history refused, no browser exceptions"
                )
                token = secrets.token_hex(32)
                sp.run(
                    ["node", str(Path(__file__).resolve().with_name("seed-reset.cjs"))],
                    cwd=app,
                    input=token,
                    text=True,
                    check=True,
                )
                changed = "New!5Ab" + secrets.token_hex(8)
                page.goto("/reset-password?token=" + token, wait_until="networkidle")
                page.locator("#new-password").fill(changed)
                page.locator("#confirm-password").fill(changed)
                with page.expect_response("**/api/auth/reset-password") as reset:
                    page.get_by_role("button", name="Reset Password").click()
                assert reset.value.status == 200, reset.value.status
                expect(
                    page.get_by_text("Password reset successfully.", exact=False)
                ).to_be_visible()
                assert "token=" not in page.url
                replay = ctx.request.post(
                    "/api/auth/reset-password",
                    data={"token": token, "newPassword": password},
                )
                assert replay.status == 400, replay.status
                page.get_by_role("link", name="Back to login").click()
                login = (
                    page.locator("form").filter(has=page.locator("[name=email]")).first
                )
                login.locator("[name=email]").fill(email.upper())
                login.locator("[name=password]").fill(changed)
                with page.expect_response("**/api/auth/login") as restarted:
                    login.locator("button[type=submit]").click()
                assert restarted.value.status == 200, restarted.value.status
                page.locator("select").first.wait_for()
                assert not errors, errors
                print(
                    "PASS local reset form, rejected token reuse and new-password login with uppercase address"
                )
            except Exception:
                print(
                    page.locator("body").inner_text()[:460]
                    if page.url != "about:blank"
                    else "page not loaded"
                )
                raise
            finally:
                b.close()
