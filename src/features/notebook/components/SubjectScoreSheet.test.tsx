import { fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const toastWarning = vi.hoisted(() => vi.fn())
vi.mock("sonner", () => ({ toast: { warning: toastWarning } }))

const setScoreMutate = vi.hoisted(() => vi.fn())

/** El Link de TanStack necesita un router montado; acá sólo lleva a la grilla del criterio. */
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params: _params,
    search: _search,
    ...rest
  }: {
    children: React.ReactNode
    to?: string
    params?: unknown
    search?: unknown
  }) => (
    <a href="#" data-to={to} {...rest}>
      {children}
    </a>
  ),
}))

import { SubjectScoreSheet } from "./SubjectScoreSheet"
import type { ClassGroupItem } from "@/features/courses/types/course"
import type {
  AssessmentEvent,
  AssessmentScore,
  Criterion,
  ScoreSheet,
} from "@/features/assessment/types"

const classGroup: ClassGroupItem = {
  id: "cg-1",
  courseId: "c-1",
  gradeName: "Primero",
  parallelName: "A",
  subjectId: "s-1",
  subjectName: "Matematica",
  teacherId: "t-1",
  teacherName: "Nora Arnez",
  active: true,
}

/** Directo: la columna de este criterio es la casilla que el docente teclea en esta hoja. */
const criterion: Criterion = {
  id: "cr-1",
  classGroupId: "cg-1",
  trimester: 1,
  dimension: "Doing",
  name: "Participacion",
  activityName: null,
  curriculumPlanId: null,
}

const students = [
  {
    courseEnrollmentId: "ce-1",
    studentId: "st-1",
    rudeCode: "1",
    identityCard: "1",
    fullName: "Ana Quispe",
    status: "Effective",
  },
  {
    courseEnrollmentId: "ce-2",
    studentId: "st-2",
    rudeCode: "2",
    identityCard: "2",
    fullName: "Luis Mamani",
    status: "Withdrawn",
  },
]

vi.mock("@/features/courses/hooks/useCourses", () => ({
  useCourseStudents: () => ({ data: { content: students }, isLoading: false }),
}))

// TrimesterSelect los lee para nombrar cada trimestre con sus fechas.
vi.mock("@/features/catalog/hooks/useCatalog", () => ({
  useTrimesters: () => ({ data: [], isLoading: false }),
}))

vi.mock("@/features/risk/hooks/useRisk", () => ({
  useClassGroupRisk: () => ({ data: [], isLoading: false }),
  usePredictClassGroupRisk: () => ({ mutate: vi.fn(), isPending: false }),
}))

// El trimestre que la hoja pidió, el último primero.
const askedTrimester = vi.hoisted(() => ({ calls: [] as number[] }))

/**
 * La respuesta de `GET /assessment-scores/sheet` que contesta el mock, y el estado del pedido.
 * Cada prueba que necesita otra cosa la pisa; `beforeEach` la deja en el criterio directo solo.
 */
const sheetState = vi.hoisted(() => ({
  sheet: null as ScoreSheet | null,
  isLoading: false,
  isError: false,
  isPlaceholderData: false,
}))

/**
 * El hook se reemplaza, pero la hoja pasa por el `indexScoreSheet` real: así la prueba cubre
 * también cómo se reparte la respuesta única en ítems y notas directas.
 */
vi.mock("@/features/assessment/hooks/useAssessment", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/assessment/hooks/useAssessment")
  >("@/features/assessment/hooks/useAssessment")
  return {
    useScoreSheet: (_classGroupId: string, trimester: number) => {
      askedTrimester.calls.push(trimester)
      const indexed = sheetState.sheet
        ? actual.indexScoreSheet(sheetState.sheet)
        : actual.indexScoreSheet({
            classGroupId: "cg-1",
            trimester,
            criteria: [],
            events: [],
            scores: [],
          })
      return {
        ...indexed,
        isLoading: sheetState.isLoading,
        isError: sheetState.isError,
        isPlaceholderData: sheetState.isPlaceholderData,
        refetch: vi.fn(),
      }
    },
    useSetScore: () => ({ mutate: setScoreMutate, isPending: false }),
    useDeleteScore: () => ({ mutate: vi.fn(), isPending: false }),
  }
})

const onlyDirect = (): ScoreSheet => ({
  classGroupId: "cg-1",
  trimester: 1,
  criteria: [criterion],
  events: [],
  scores: [],
})

beforeEach(() => {
  sheetState.sheet = onlyDirect()
  sheetState.isLoading = false
  sheetState.isError = false
  sheetState.isPlaceholderData = false
})

vi.mock("@/features/assessment/components/CriteriaManager", () => ({
  CriteriaManager: () => null,
}))

const rowOf = (name: string) =>
  screen.getByText(name).closest("tr") as HTMLElement

/**
 * La misma regla que en la grilla de criterio, y por eso está acá también: son dos puertas a la
 * misma nota. Arreglar una sola deja la otra abierta.
 */
describe("SubjectScoreSheet, estudiante dado de baja", () => {
  it("no deja teclear la nota del retirado", () => {
    render(<SubjectScoreSheet classGroup={classGroup} />)

    const inputs = within(rowOf("Luis Mamani")).getAllByRole("spinbutton")
    expect(inputs).not.toHaveLength(0)
    for (const input of inputs) expect(input).toBeDisabled()
  })

  it("dice en la fila por qué está apagada", () => {
    render(<SubjectScoreSheet classGroup={classGroup} />)

    expect(rowOf("Luis Mamani")).toHaveTextContent(/dado de baja/i)
  })

  it("deja calificar al resto del curso", () => {
    render(<SubjectScoreSheet classGroup={classGroup} />)

    const inputs = within(rowOf("Ana Quispe")).getAllByRole("spinbutton")
    expect(inputs).not.toHaveLength(0)
    for (const input of inputs) expect(input).toBeEnabled()
    expect(rowOf("Ana Quispe")).not.toHaveTextContent(/dado de baja/i)
  })
})

describe("SubjectScoreSheet, enlace al resumen del estudiante", () => {
  const summaryLink = (name: string) =>
    screen.getByText(name).closest("a") as HTMLElement | null

  it("lleva el nombre al resumen cuando se pide el enlace", () => {
    render(<SubjectScoreSheet classGroup={classGroup} studentSummaryLink />)

    expect(summaryLink("Ana Quispe")).toHaveAttribute(
      "data-to",
      "/scores/$classGroupId/estudiante/$enrollmentId"
    )
  })

  it("deja el nombre como texto sin el enlace", () => {
    render(<SubjectScoreSheet classGroup={classGroup} />)

    expect(summaryLink("Ana Quispe")).toBeNull()
  })
})

/**
 * El tope de la dimensión se sigue aplicando, pero ya no en silencio: un 999 que se
 * guarda como 40 sin avisar se lee como un error del sistema.
 */
describe("SubjectScoreSheet, nota fuera del rango", () => {
  beforeEach(() => {
    toastWarning.mockClear()
    setScoreMutate.mockClear()
  })

  const typeAndLeave = (value: string) => {
    const [input] = within(rowOf("Ana Quispe")).getAllByRole("spinbutton")
    fireEvent.change(input, { target: { value } })
    fireEvent.blur(input)
    return input
  }

  it("avisa que la nota excede el límite y guarda el tope", () => {
    render(<SubjectScoreSheet classGroup={classGroup} />)

    const input = typeAndLeave("999")

    expect(toastWarning).toHaveBeenCalledWith(
      "999 excede el límite de 40; se registró 40."
    )
    expect(setScoreMutate).toHaveBeenCalledWith(
      expect.objectContaining({ score: 40 })
    )
    expect(input).toHaveValue(40)
  })

  it("avisa que una nota negativa se registró como 0", () => {
    render(<SubjectScoreSheet classGroup={classGroup} />)

    typeAndLeave("-3")

    expect(toastWarning).toHaveBeenCalledWith(
      "-3 es menor que 0; se registró 0."
    )
  })

  it("no avisa cuando la nota está dentro del rango", () => {
    render(<SubjectScoreSheet classGroup={classGroup} />)

    typeAndLeave("30")

    expect(toastWarning).not.toHaveBeenCalled()
    expect(setScoreMutate).toHaveBeenCalledWith(
      expect.objectContaining({ score: 30 })
    )
  })
})

describe("SubjectScoreSheet, trimestre inicial", () => {
  beforeEach(() => {
    askedTrimester.calls = []
  })

  it("abre en el trimestre que recibe", () => {
    render(<SubjectScoreSheet classGroup={classGroup} initialTrimester={2} />)

    expect(askedTrimester.calls.at(-1)).toBe(2)
  })

  it("sin trimestre recibido abre en el 1", () => {
    render(<SubjectScoreSheet classGroup={classGroup} />)

    expect(askedTrimester.calls.at(-1)).toBe(1)
  })
})

/**
 * La hoja sale de un solo pedido. Antes eran uno por criterio, uno por ítem y uno por criterio
 * directo, y cambiar rápido de materia chocaba con el límite de pedidos de la API.
 */
describe("SubjectScoreSheet, hoja en un solo pedido", () => {
  const activityCriterion: Criterion = {
    id: "cr-2",
    classGroupId: "cg-1",
    trimester: 1,
    dimension: "Doing",
    name: "Revision de cuadernos",
    activityName: "Cuadernos",
    curriculumPlanId: null,
  }
  const item = (id: string): AssessmentEvent => ({
    id,
    criterionId: "cr-2",
    classGroupId: "cg-1",
    trimester: 1,
    dimension: "Doing",
    title: id,
  })
  const score = (
    id: string,
    target: { eventId?: string; criterionId: string },
    value: number
  ): AssessmentScore => ({
    id,
    courseEnrollmentId: "ce-1",
    eventId: target.eventId ?? null,
    criterionId: target.criterionId,
    score: value,
    recordedAt: null,
    updatedAt: null,
  })

  it("dibuja la nota directa y el promedio de los ítems desde la misma respuesta", () => {
    sheetState.sheet = {
      classGroupId: "cg-1",
      trimester: 1,
      criteria: [criterion, activityCriterion],
      events: [item("ev-1"), item("ev-2")],
      scores: [
        score("s-1", { criterionId: "cr-1" }, 35),
        score("s-2", { eventId: "ev-1", criterionId: "cr-2" }, 30),
        score("s-3", { eventId: "ev-2", criterionId: "cr-2" }, 20),
      ],
    }

    render(<SubjectScoreSheet classGroup={classGroup} />)

    const row = within(rowOf("Ana Quispe"))
    // La directa es la casilla que se teclea; el criterio de actividad es un enlace con el promedio.
    expect(row.getByRole("spinbutton")).toHaveValue(35)
    expect(
      row.getByTitle(/Calificar los criterios de "Cuadernos"/)
    ).toHaveTextContent("25")
  })

  /** Una lista vacía no puede decir lo mismo que un pedido que falló. */
  it("avisa que no pudo cargar, en lugar de pedir que se definan criterios", () => {
    sheetState.sheet = null
    sheetState.isError = true

    render(<SubjectScoreSheet classGroup={classGroup} />)

    expect(screen.getByText(/no se pudo cargar la hoja/i)).toBeInTheDocument()
    expect(
      screen.queryByText(/define criterios antes de cargar notas/i)
    ).toBeNull()
  })

  /**
   * Mientras llega el trimestre nuevo se ve el anterior. Una nota tecleada en ese momento caería
   * sobre un criterio del otro trimestre.
   */
  it("no deja teclear mientras muestra el trimestre anterior", () => {
    sheetState.isPlaceholderData = true

    render(<SubjectScoreSheet classGroup={classGroup} />)

    for (const input of within(rowOf("Ana Quispe")).getAllByRole("spinbutton"))
      expect(input).toBeDisabled()
  })
})
