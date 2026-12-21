/** @jest-environment node */
import type { NextApiRequest, NextApiResponse } from "next"
import { createMocks } from "node-mocks-http"
import { User } from "../../src/models/User"

const mockSave = jest.fn()

const mockFindOne = jest.fn()

jest.mock("../../src/utils/database", () => ({ connectToDatabase: jest.fn() }))
jest.mock("../../src/utils/logger", () => ({ error: jest.fn() }))
jest.mock("../../src/models/User", () => ({
  User: Object.assign(jest.fn(() => ({ save: mockSave })), { findOne: (...args: unknown[]) => mockFindOne(...args) }),
}))

const email = "reader@example.test"
const password = "ValidTest!123"
let auth: typeof import("../../src/pages/api/auth/[...auth]").default

beforeAll(async () => {
  process.env.JWT_SECRET = "local-only-session-test-secret"
  auth = (await import("../../src/pages/api/auth/[...auth]")).default
})

beforeEach(() => jest.clearAllMocks())

async function call(action: string, body: Record<string, string> = {}, method: "GET" | "POST" = "POST", token?: string) {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
    query: { auth: [action] },
    body,
    cookies: token ? { token } : {},
    headers: { "x-forwarded-for": "127.0.0.1" },
  })
  await auth(req, res)
  return res
}

test("registration saves the normalized address and only returns a confirmation", async () => {
  mockSave.mockResolvedValueOnce(undefined)
  const response = await call("register", { username: "reader", email: email.toUpperCase(), password })
  expect(response._getStatusCode()).toBe(201)
  expect(User).toHaveBeenCalledWith({ username: "reader", email, password })
  expect(mockSave).toHaveBeenCalledTimes(1)
  expect(response._getJSONData()).toEqual({ message: "User registered successfully" })
})

test("login normalizes the email and restores the session from the cookie", async () => {
  const comparePassword = jest.fn().mockResolvedValue(true)
  mockFindOne.mockResolvedValueOnce({ _id: "reader-id", comparePassword })
  const login = await call("login", { email: email.toUpperCase(), password })
  expect(login._getStatusCode()).toBe(200)
  expect(mockFindOne).toHaveBeenCalledWith({ email })
  expect(comparePassword).toHaveBeenCalledWith(password)
  expect(login._getJSONData()).not.toHaveProperty("token")
  const header = String(login.getHeader("Set-Cookie"))
  expect(header).toContain("HttpOnly")
  const token = header.split(";")[0].slice("token=".length)
  const me = await call("me", {}, "GET", token)
  expect(me._getJSONData()).toEqual({ userId: "reader-id", isAuthenticated: true })
})

test("invalid credentials return the same response for both failure modes", async () => {
  mockFindOne.mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ comparePassword: jest.fn().mockResolvedValue(false) })
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await call("login", { email, password })
    expect(result._getStatusCode()).toBe(401)
    expect(result._getJSONData()).toEqual({ error: { message: "Invalid credentials", code: "AuthenticationError" } })
    expect(result.getHeader("Set-Cookie")).toBeUndefined()
  }
})

test("logout clears the cookie on POST and rejects GET", async () => {
  expect((await call("logout", {}, "GET"))._getStatusCode()).toBe(405)
  const logout = await call("logout")
  expect(logout._getStatusCode()).toBe(200)
  expect(logout.getHeader("Set-Cookie")).toContain("Max-Age=0")
})
