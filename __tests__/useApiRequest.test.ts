import { act, renderHook } from "@testing-library/react"
import fetchMock from "jest-fetch-mock"
import { useApiRequest } from "@/src/hooks/useApiRequest"

describe("useApiRequest", () => {
  beforeEach(() => {
    fetchMock.enableMocks()
    fetchMock.resetMocks()
  })

  afterEach(() => fetchMock.disableMocks())

  it("returns the JSON payload and clears loading", async () => {
    fetchMock.mockResponseOnce(JSON.stringify({ data: "test" }))
    const { result } = renderHook(() => useApiRequest())
    await act(async () => {
      await expect(result.current.request({ url: "https://api.example.com" }))
        .resolves.toEqual({ data: "test" })
    })
    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it("rejects a missing resource and preserves its status", async () => {
    fetchMock.mockResponseOnce("", { status: 404 })
    const { result } = renderHook(() => useApiRequest())
    await act(async () => {
      await expect(result.current.request({ url: "https://api.example.com" }))
        .rejects.toMatchObject({ status: 404, message: expect.stringContaining("HTTP error") })
    })
    expect(result.current.loading).toBe(false)
    expect(result.current.error?.status).toBe(404)
  })
})
