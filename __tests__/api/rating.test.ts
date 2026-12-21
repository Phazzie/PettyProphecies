/** @jest-environment node */
import type { NextApiRequest, NextApiResponse } from "next"
import { createMocks } from "node-mocks-http"
import reading from "../../src/pages/api/tarot-reading"
import { Reading } from "../../src/models/Reading"
import { connectToDatabase } from "../../src/utils/database"

jest.mock("../../src/utils/database", () => ({ connectToDatabase: jest.fn() }))
jest.mock("../../src/utils/logger", () => ({ error: jest.fn(), info: jest.fn() }))
jest.mock("../../src/models/Reading", () => ({ Reading: { findOneAndUpdate: jest.fn() } }))
jest.mock("../../src/middleware/auth", () => ({ authMiddleware: (handler: unknown) => handler }))
jest.mock("../../src/middleware/csrf", () => ({ withCsrf: (handler: unknown) => handler }))

const readingId = "1234567890abcdef12345678"
beforeEach(() => jest.clearAllMocks())

async function rate(id: unknown, rating: unknown) {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "PUT", body: { readingId: id, rating }, headers: { "x-forwarded-for": "127.0.0.1" },
  })
  req.userId = "reader"
  await reading(req, res)
  return res._getStatusCode()
}

test("invalid identifiers and non-whole or out-of-range ratings never reach the database", async () => {
  for (const id of [null, 12, [], {}, "not-an-id"]) expect(await rate(id, 3)).toBe(400)
  for (const stars of [0, 3.5, 6, "4", null]) expect(await rate(readingId, stars)).toBe(400)
  expect(connectToDatabase).not.toHaveBeenCalled()
  expect(Reading.findOneAndUpdate).not.toHaveBeenCalled()
})

test("the rating update requires a reading owned by the session user", async () => {
  jest.mocked(Reading.findOneAndUpdate).mockResolvedValueOnce(null).mockResolvedValueOnce({ rating: 4 })
  expect(await rate(readingId, 4)).toBe(400)
  expect(Reading.findOneAndUpdate).toHaveBeenCalledWith(
    { _id: readingId, userId: "reader" }, { rating: 4 }, { new: true },
  )
  expect(await rate(readingId, 4)).toBe(200)
})
