import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const create = vi.hoisted(() => vi.fn())
const update = vi.hoisted(() => vi.fn())
const remove = vi.hoisted(() => vi.fn())
const deactivate = vi.hoisted(() => vi.fn())
const activate = vi.hoisted(() => vi.fn())
const resolved = vi.hoisted(() => vi.fn(() => Promise.resolve({})))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock("../services/academicServices", () => ({
  GradeAdminService: { create: resolved, update: resolved, remove: resolved },
  KnowledgeAreaAdminService: {},
  LevelService: { create: resolved, update: resolved, remove: resolved },
  ParallelService: { create: resolved, update: resolved, remove: resolved },
  SubjectAdminService: { create, update, remove, deactivate, activate },
  TrimesterPeriodService: {},
}))
vi.mock("sonner", () => ({ toast }))

import {
  useActivateSubject,
  useCreateGrade,
  useCreateLevel,
  useCreateParallel,
  useCreateSubject,
  useDeleteGrade,
  useDeleteLevel,
  useDeleteParallel,
  useUpdateGrade,
  useUpdateLevel,
  useUpdateParallel,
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

describe("grade, level and parallel mutations refresh the catalog", () => {
  /**
   * The course-subject assignment form reads grades and parallels from the catalog, cached five
   * minutes. A grade created here did not show up there until the cache expired.
   */
  it.each([
    ["create grade", useCreateGrade, { name: "7mo", id_level: 1 }, "grades"],
    [
      "update grade",
      useUpdateGrade,
      { id: 1, name: "7mo", id_level: 1 },
      "grades",
    ],
    ["delete grade", useDeleteGrade, 1, "grades"],
    ["create level", useCreateLevel, { name: "Primaria" }, "grades"],
    ["update level", useUpdateLevel, { id: 1, name: "Primaria" }, "grades"],
    ["delete level", useDeleteLevel, 1, "grades"],
    ["create parallel", useCreateParallel, { name: "C" }, "parallels"],
    ["update parallel", useUpdateParallel, { id: 1, name: "C" }, "parallels"],
    ["delete parallel", useDeleteParallel, 1, "parallels"],
  ] as const)("%s", async (_name, useHook, variables, catalog) => {
    const invalidate = vi.spyOn(qc, "invalidateQueries")
    const { result } = renderHook(() => useHook(), { wrapper })

    ;(result.current.mutate as (v: unknown) => void)(variables)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const keys = invalidate.mock.calls.map((c) => c[0]?.queryKey)
    expect(keys).toContainEqual(["catalog", catalog])
  })
})
