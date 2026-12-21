import { act, renderHook, waitFor } from "@testing-library/react"
import fetchMock from "jest-fetch-mock"
import { AuthProvider, useAuth } from "@/lib/AuthContext"

describe("AuthContext", () => {
  beforeEach(() => {
    fetchMock.enableMocks()
    fetchMock.resetMocks()
  })

  afterEach(() => fetchMock.disableMocks())

  it("restores the current user from the session and awaits logout", async () => {
    fetchMock.mockResponseOnce(JSON.stringify({ isAuthenticated: true, userId: "reader-42" }))
    const { result } = renderHook(useAuth, { wrapper: AuthProvider })
    await waitFor(() => expect(result.current.userId).toBe("reader-42"))
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/me")
    expect(result.current.isAuthenticated).toBe(true)

    fetchMock.mockResponseOnce("{}")
    await act(async () => result.current.logout())
    expect(fetchMock).toHaveBeenLastCalledWith("/api/auth/logout", { method: "POST" })
    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.userId).toBeNull()
  })

  it("allows login following a signed-out session check", async () => {
    fetchMock.mockResponseOnce("", { status: 401 })
    const { result } = renderHook(useAuth, { wrapper: AuthProvider })
    await act(async () => { await fetchMock.mock.results[0].value })
    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.userId).toBeNull()
    act(() => result.current.login())
    expect(result.current.isAuthenticated).toBe(true)
  })
})
