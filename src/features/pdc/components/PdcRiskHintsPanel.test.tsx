import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const useCoursePlanningRisk = vi.hoisted(() => vi.fn())

vi.mock("@/features/risk/hooks/useRisk", () => ({ useCoursePlanningRisk }))

// The real selector is a Radix Select fed by the catalog; what is under test is that the panel asks
// for the trimester it is handed, not how the menu opens.
vi.mock("@/components/shared/TrimesterSelect", () => ({
  TrimesterSelect: ({
    value,
    onChange,
  }: {
    value: number
    onChange: (t: number) => void
  }) => (
    <button type="button" onClick={() => onChange(3)}>
      trimestre {value}
    </button>
  ),
}))

import { PdcRiskHintsPanel } from "./PdcRiskHintsPanel"

const query = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isLoading: false,
  isError: false,
  ...over,
})

const planning = (over: Record<string, unknown> = {}) => ({
  courseId: "12",
  trimester: 2,
  enrolled: 30,
  critical: 2,
  atRisk: 5,
  safe: 18,
  outstanding: 3,
  unpredicted: 2,
  attendancePct: 91.4,
  dimensions: [
    { dimension: "BEING", averagePct: 78.5 },
    { dimension: "KNOWING", averagePct: 61.2 },
    { dimension: "DOING", averagePct: 70.0 },
    { dimension: "DECIDING", averagePct: 80.0 },
  ],
  weakestDimension: "KNOWING",
  students: [
    {
      studentId: "5",
      studentName: "Pérez Juan",
      riskLevel: "RiesgoCritico",
      attendancePct: 70.0,
      subjects: [
        {
          classGroupId: "9",
          subjectName: "Matemática",
          riskLevel: "RiesgoCritico",
          weakestDimension: "KNOWING",
          weakestPct: 40.0,
        },
      ],
    },
  ],
  ...over,
})

describe("PdcRiskHintsPanel", () => {
  beforeEach(() => useCoursePlanningRisk.mockReset())

  it("counts the course's students in each band", () => {
    useCoursePlanningRisk.mockReturnValue(query({ data: planning() }))

    render(<PdcRiskHintsPanel courseId="12" defaultTrimester={2} />)

    expect(screen.getByText("Datos para la planificación")).toBeInTheDocument()
    expect(screen.getByTestId("band-RiesgoCritico")).toHaveTextContent("2")
    expect(screen.getByTestId("band-EnRiesgo")).toHaveTextContent("5")
    expect(screen.getByTestId("band-SinRiesgo")).toHaveTextContent("18")
    expect(screen.getByTestId("band-Sobresaliente")).toHaveTextContent("3")
    expect(screen.getByTestId("band-unpredicted")).toHaveTextContent("2")
    expect(screen.getByText(/91,4 %/)).toBeInTheDocument()
  })

  it("asks for the plan's own trimester first", () => {
    useCoursePlanningRisk.mockReturnValue(query({ data: planning() }))

    render(<PdcRiskHintsPanel courseId="12" defaultTrimester={2} />)

    expect(useCoursePlanningRisk).toHaveBeenLastCalledWith("12", 2)
  })

  /** The weakest dimension is named in words, not only painted: colour alone says nothing to a screen reader. */
  it("marks the weakest dimension and gives every bar its value", () => {
    useCoursePlanningRisk.mockReturnValue(query({ data: planning() }))

    render(<PdcRiskHintsPanel courseId="12" defaultTrimester={2} />)

    const knowing = screen.getByTestId("dimension-KNOWING")
    expect(knowing).toHaveAttribute("data-weakest", "true")
    expect(knowing).toHaveTextContent("Saber")
    expect(knowing).toHaveTextContent("61,2 %")
    expect(knowing).toHaveTextContent(/más baja/i)
    expect(screen.getByTestId("dimension-BEING")).toHaveAttribute(
      "data-weakest",
      "false"
    )
  })

  it("lists each flagged student with the dimension that pulls each subject down", () => {
    useCoursePlanningRisk.mockReturnValue(query({ data: planning() }))

    render(<PdcRiskHintsPanel courseId="12" defaultTrimester={2} />)

    expect(screen.getByText("Pérez Juan")).toBeInTheDocument()
    expect(screen.getByText("Matemática — Saber 40 %")).toBeInTheDocument()
    expect(screen.getByText(/Asistencia: 70 %/)).toBeInTheDocument()
    expect(
      screen.getByText(/El modelo solo emite una alerta/)
    ).toBeInTheDocument()
  })

  /** A failed request is not an empty course: "nadie en riesgo" on the day the list never loaded is a lie. */
  it("says the data failed to load rather than showing an empty course", () => {
    useCoursePlanningRisk.mockReturnValue(query({ isError: true }))

    render(<PdcRiskHintsPanel courseId="12" defaultTrimester={2} />)

    expect(
      screen.getByText(/No se pudieron cargar los datos de riesgo/)
    ).toBeInTheDocument()
    expect(screen.queryByText(/Ningún estudiante/)).not.toBeInTheDocument()
    expect(
      screen.queryByText(/Aún no hay predicciones/)
    ).not.toBeInTheDocument()
  })

  it("says nothing has been predicted yet when the model never ran on the course", () => {
    useCoursePlanningRisk.mockReturnValue(
      query({
        data: planning({
          critical: 0,
          atRisk: 0,
          safe: 0,
          outstanding: 0,
          unpredicted: 30,
          attendancePct: null,
          weakestDimension: null,
          dimensions: [],
          students: [],
        }),
      })
    )

    render(<PdcRiskHintsPanel courseId="12" defaultTrimester={2} />)

    expect(
      screen.getByText(/Aún no hay predicciones para este trimestre/)
    ).toBeInTheDocument()
    expect(screen.queryByText(/Ningún estudiante/)).not.toBeInTheDocument()
  })

  it("says nobody is flagged when predictions exist but none raised an alert", () => {
    useCoursePlanningRisk.mockReturnValue(
      query({
        data: planning({
          critical: 0,
          atRisk: 0,
          safe: 27,
          outstanding: 3,
          unpredicted: 0,
          students: [],
        }),
      })
    )

    render(<PdcRiskHintsPanel courseId="12" defaultTrimester={2} />)

    expect(
      screen.getByText("Ningún estudiante con alerta en este trimestre.")
    ).toBeInTheDocument()
    expect(
      screen.queryByText(/Aún no hay predicciones/)
    ).not.toBeInTheDocument()
  })

  it("asks again for the trimester the teacher picks", async () => {
    useCoursePlanningRisk.mockReturnValue(query({ data: planning() }))

    render(<PdcRiskHintsPanel courseId="12" defaultTrimester={2} />)
    await userEvent.click(screen.getByRole("button", { name: "trimestre 2" }))

    expect(useCoursePlanningRisk).toHaveBeenLastCalledWith("12", 3)
  })
})
