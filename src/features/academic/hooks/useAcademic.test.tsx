import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const create = vi.hoisted(() => vi.fn())
const update = vi.hoisted(() => vi.fn())
const remove = vi.hoisted(() => vi.fn())
const deactivate = vi.hoisted(() => vi.fn())
const activate = vi.hoisted(() => vi.fn())
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock("../services/academicServices", () => ({
  GradeAdminService: {},
  KnowledgeAreaAdminService: {},
  LevelService: {},
  ParallelService: {},
  SubjectAdminService: { create, update, remove, deactivate, activate },
  TrimesterPeriodService: {},
}))
vi.mock("sonner", () => ({ toast }))

import {
  useActivateSubject,
  useCreateSubject,
  useDeactivateSubject,
  useDeleteSubject,
  useUpdateSubject,
} from "./useAcademic"

let qc: QueryClient

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
)

beforeEach(() => {
  vi.clearAllMocks()
  create.mockResolvedValue({})
  update.mockResolvedValue({})
  remove.mockResolvedValue(undefined)
  deactivate.mockResolvedValue(undefined)
  activate.mockResolvedValue(undefined)
  qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
})

describe("subject mutations keep the pickers fresh", () => {
  it.each([
    [
      "create",
      useCreateSubject,
      { name: "Física", id_area: 1, technical: false },
    ],
    [
      "update",
      useUpdateSubject,
      { id: "s1", name: "Física", id_area: 1, technical: false },
    ],
    ["delete", useDeleteSubject, "s1"],
    ["deactivate", useDeactivateSubject, "s1"],
    ["activate", useActivateSubject, "s1"],
  ] as const)(
    "%s invalidates the admin list and the catalog subjects",
    async (_name, useHook, variables) => {
      const invalidate = vi.spyOn(qc, "invalidateQueries")
      const { result } = renderHook(() => useHook(), { wrapper })

      // The three hooks take different variable shapes; the table pairs each correctly.
      ;(result.current.mutate as (v: unknown) => void)(variables)
      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      const keys = invalidate.mock.calls.map((c) => c[0]?.queryKey)
      expect(keys).toContainEqual(["subjects"])
      expect(keys).toContainEqual(["catalog", "subjects"])
    }
  )
})

describe("subject lifecycle", () => {
  it.each([
    ["deactivates", useDeactivateSubject, deactivate, "Materia desactivada."],
    ["reactivates", useActivateSubject, activate, "Materia reactivada."],
    [
      "deletes for good",
      useDeleteSubject,
      remove,
      "Materia eliminada definitivamente.",
    ],
  ] as const)(
    "%s through its own call and says so",
    async (_n, useHook, call, message) => {
      const { result } = renderHook(() => useHook(), { wrapper })

      result.current.mutate("s1")
      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      expect(call).toHaveBeenCalledWith("s1")
      expect(toast.success).toHaveBeenCalledWith(message)
    }
  )
})
