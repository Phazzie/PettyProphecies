/** @jest-environment node */
import type { NextApiRequest, NextApiResponse } from "next"
import { createMocks } from "node-mocks-http"
import forgot from "../../src/pages/api/auth/forgot-password"
import reset from "../../src/pages/api/auth/reset-password"
import { PasswordReset } from "../../src/models/PasswordReset"
import logger from "../../src/utils/logger"

const mockSend = jest.fn()
jest.mock("resend", () => ({ Resend: jest.fn(() => ({ emails: { send: mockSend } })) }))
const mockFindOne = jest.fn()
const mockFindById = jest.fn()

jest.mock("../../src/utils/database", () => ({ connectToDatabase: jest.fn() }))
jest.mock("../../src/utils/logger", () => ({ error: jest.fn() }))
jest.mock("../../src/models/User", () => ({ User: { findOne: (...args: unknown[]) => mockFindOne(...args), findById: (...args: unknown[]) => mockFindById(...args) } }))
jest.mock("../../src/models/PasswordReset", () => ({
  PasswordReset: { deleteMany: jest.fn(), create: jest.fn(), findOneAndDelete: jest.fn() },
}))

const email = "reader@example.test"
beforeEach(() => {
  jest.clearAllMocks()
  process.env.RESEND_API_KEY = "mock-only"
  process.env.NEXT_PUBLIC_APP_URL = "https://tarot.example.test/"
})

async function post(handler: typeof forgot, body: Record<string, string>) {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "POST", body, headers: { "x-forwarded-for": "127.0.0.1" },
  })
  await handler(req, res)
  return res
}

test("missing mail configuration fails before user lookup", async () => {
  delete process.env.RESEND_API_KEY
  const result = await post(forgot, { email })
  expect(result._getStatusCode()).toBe(503)
  expect(mockFindOne).not.toHaveBeenCalled()
  expect(mockSend).not.toHaveBeenCalled()
})

test("the recovery email links to the form and the response never contains the link", async () => {
  mockFindOne.mockResolvedValueOnce({ _id: "reader" }).mockResolvedValueOnce(null)
  mockSend.mockResolvedValueOnce({ error: null })
  const known = await post(forgot, { email: email.toUpperCase() })
  expect(known._getStatusCode()).toBe(200)
  expect(mockFindOne).toHaveBeenCalledWith({ email })
  const { token } = jest.mocked(PasswordReset.create).mock.calls[0][0] as { token: string }
  expect(token).toHaveLength(64)
  expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({
    to: email, html: expect.stringContaining(`href="https://tarot.example.test/reset-password?token=${token}"`),
  }))
  expect(known._getData()).not.toContain(token)
  const unknown = await post(forgot, { email: "unknown@example.test" })
  expect(unknown._getJSONData()).toEqual(known._getJSONData())
  expect(mockSend).toHaveBeenCalledTimes(1)
})

test("provider failure leaves the same public response and a generic diagnostic", async () => {
  mockFindOne.mockResolvedValueOnce({ _id: "reader" }).mockResolvedValueOnce(null)
  mockSend.mockResolvedValueOnce({ error: { message: "provider failure" } })
  const failure = await post(forgot, { email })
  const absent = await post(forgot, { email: "unknown@example.test" })
  expect(failure._getJSONData()).toEqual(absent._getJSONData())
  expect(logger.error).toHaveBeenCalledWith("Password recovery failed")
})

test("only a current unused link may update the password", async () => {
  const save = jest.fn()
  const user = { _id: "reader", password: "original", save }
  mockFindById.mockResolvedValueOnce(user)
  jest.mocked(PasswordReset.findOneAndDelete).mockResolvedValueOnce({ userId: "reader" }).mockResolvedValueOnce(null)
  const body = { token: "test-only", newPassword: "NewExample!123" }
  expect((await post(reset, body))._getStatusCode()).toBe(200)
  expect(PasswordReset.findOneAndDelete).toHaveBeenCalledWith({ token: body.token, expiresAt: { $gt: expect.any(Date) } })
  expect(user.password).toBe(body.newPassword)
  expect((await post(reset, body))._getStatusCode()).toBe(400)
  expect(save).toHaveBeenCalledTimes(1)
})
