import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const withdraw = vi.hoisted(() => vi.fn())

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }))
vi.mock("../services/studentService", () => ({ StudentService: { withdraw } }))
vi.mock("../services/studentDirectoryService", () => ({
  StudentDirectoryService: {},
}))

import { useWithdrawStudent } from "./useStudentDirectory"

beforeEach(() => {
  vi.clearAllMocks()
  withdraw.mockResolvedValue(undefined)
})

describe("useWithdrawStudent", () => {
  /**
   * A withdrawal changes the course's head count, its roster, the teacher's roster and the
   * movement reports. Invalidating only ["courses"] left all of those showing the student.
   */
  it("refreshes every list the withdrawn student appears in", async () => {
    const qc = new QueryClient()
    const invalidate = vi.spyOn(qc, "invalidateQueries")
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useWithdrawStudent(), { wrapper })

    result.current.mutate({ id: "st-1", payload: {} as never })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const keys = invalidate.mock.calls.map((c) => c[0]?.queryKey)
    expect(keys).toEqual(
      expect.arrayContaining([
        ["students"],
        ["teachers"],
        ["courses"],
        ["course-overview"],
        ["course-students"],
      ])
    )
  })
})
