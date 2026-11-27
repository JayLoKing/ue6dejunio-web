import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }))

const setScore = vi.hoisted(() => vi.fn())
const createCriterion = vi.hoisted(() => vi.fn())
vi.mock("../services/assessmentService", () => ({
  CriterionService: { create: createCriterion },
  AssessmentEventService: {},
  AssessmentScoreService: { setScore },
  ScoreSheetService: {},
}))

import {
  indexScoreSheet,
  useCreateCriterion,
  useSetScore,
} from "./useAssessment"
import type {
  AssessmentEvent,
  AssessmentScore,
  Criterion,
  ScoreSheet,
} from "../types"

const criterion = (id: string, activityName: string | null): Criterion => ({
  id,
  classGroupId: "cg-1",
  trimester: 1,
  dimension: "Doing",
  name: id,
  activityName,
  curriculumPlanId: null,
})

const event = (id: string, criterionId: string): AssessmentEvent => ({
  id,
  criterionId,
  classGroupId: "cg-1",
  trimester: 1,
  dimension: "Doing",
  title: id,
})

const score = (
  id: string,
  ce: string,
  target: { eventId?: string; criterionId: string },
  value: number
): AssessmentScore => ({
  id,
  courseEnrollmentId: ce,
  eventId: target.eventId ?? null,
  criterionId: target.criterionId,
  score: value,
  recordedAt: null,
  updatedAt: null,
})

describe("indexScoreSheet", () => {
  const sheet: ScoreSheet = {
    classGroupId: "cg-1",
    trimester: 1,
    criteria: [criterion("cr-act", "Revisión"), criterion("cr-dir", null)],
    events: [event("ev-1", "cr-act"), event("ev-2", "cr-act")],
    scores: [
      score("s-1", "ce-1", { eventId: "ev-1", criterionId: "cr-act" }, 30),
      score("s-2", "ce-1", { eventId: "ev-2", criterionId: "cr-act" }, 20),
      score("s-3", "ce-1", { criterionId: "cr-dir" }, 35),
    ],
  }

  it("agrupa los ítems por su criterio, en el orden en que llegan", () => {
    const { eventsByCriterion } = indexScoreSheet(sheet)

    expect(eventsByCriterion["cr-act"]?.map((e) => e.id)).toEqual([
      "ev-1",
      "ev-2",
    ])
    expect(eventsByCriterion["cr-dir"]).toBeUndefined()
  })

  it("pone la nota de un ítem bajo el ítem, no bajo el criterio", () => {
    const { eventMatrix, directMatrix } = indexScoreSheet(sheet)

    expect(eventMatrix["ev-1"]?.["ce-1"]?.score).toBe(30)
    expect(eventMatrix["ev-2"]?.["ce-1"]?.score).toBe(20)
    expect(directMatrix["cr-act"]).toBeUndefined()
  })

  it("pone la nota directa bajo su criterio", () => {
    const { directMatrix } = indexScoreSheet(sheet)

    expect(directMatrix["cr-dir"]?.["ce-1"]).toEqual({
      id: "s-3",
      score: 35,
      recordedAt: null,
      updatedAt: null,
    })
  })

  /**
   * Un criterio de actividad se califica por sus ítems. Si quedara una nota directa vieja suya,
   * no tiene casilla donde leerse, y meterla en la matriz la haría pasar por la nota del criterio.
   */
  it("descarta la nota directa de un criterio que tiene ítems", () => {
    const { directMatrix } = indexScoreSheet({
      ...sheet,
      scores: [score("s-9", "ce-1", { criterionId: "cr-act" }, 40)],
    })

    expect(directMatrix["cr-act"]).toBeUndefined()
  })
})

/**
 * La hoja de la materia trae criterios, ítems y notas en una sola respuesta: si una mutación no
 * la invalida, el docente guarda y sigue viendo lo de antes.
 */
describe("las mutaciones refrescan la hoja de la materia", () => {
  let qc: QueryClient
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )

  beforeEach(() => {
    vi.clearAllMocks()
    qc = new QueryClient({ defaultOptions: { mutations: { retry: 0 } } })
  })

  it("al guardar una nota", async () => {
    setScore.mockResolvedValue({})
    const invalidate = vi.spyOn(qc, "invalidateQueries")
    const { result } = renderHook(() => useSetScore(), { wrapper })

    await act(() =>
      result.current.mutateAsync({
        id_course_enrollment: "ce-1",
        id_criterion: "cr-dir",
        score: 30,
      })
    )

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["score-sheet"] })
  })

  it("al crear un criterio", async () => {
    createCriterion.mockResolvedValue({})
    const invalidate = vi.spyOn(qc, "invalidateQueries")
    const { result } = renderHook(() => useCreateCriterion(), { wrapper })

    await act(() =>
      result.current.mutateAsync({
        id_class_group: "cg-1",
        trimester: 1,
        dimension: "Doing",
        name: "Participación",
      })
    )

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["score-sheet"] })
  })
})
