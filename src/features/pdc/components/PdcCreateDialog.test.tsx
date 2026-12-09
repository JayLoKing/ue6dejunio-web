import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { AxiosError, type AxiosResponse } from "axios"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mutate = vi.hoisted(() => vi.fn())
const trimesters = vi.hoisted(() => ({
  data: [] as {
    id: string
    trimester: number
    startDate: string
    endDate: string
  }[],
}))

vi.mock("../hooks/usePdc", () => ({
  useCreatePdc: () => ({ mutate, isPending: false }),
}))
vi.mock("@/features/catalog/hooks/useCatalog", () => ({
  useAcademicYears: () => ({
    data: [
      { id: 1, year: 2025, active: false, closed: true },
      { id: 2, year: 2026, active: true, closed: false },
    ],
  }),
  useTrimesters: () => trimesters,
}))

beforeEach(() => {
  mutate.mockReset()
  trimesters.data = []
})

const CONFIGURED = [
  { id: "t1", trimester: 1, startDate: "2026-02-02", endDate: "2026-05-15" },
  { id: "t2", trimester: 2, startDate: "2026-05-18", endDate: "2026-08-28" },
  { id: "t3", trimester: 3, startDate: "2026-08-31", endDate: "2026-12-04" },
]

import { PdcCreateDialog } from "./PdcCreateDialog"

const renderDialog = () =>
  render(
    <PdcCreateDialog
      open
      courses={[{ id: "c-1", name: '1ro "A"' }]}
      onClose={vi.fn()}
      onCreated={vi.fn()}
    />
  )

describe("PdcCreateDialog", () => {
  // A plan belongs to the active gestión: its month cannot fall in another year.
  it("keeps the plan's period inside the active gestión", async () => {
    renderDialog()

    const start = screen.getByLabelText("Del")
    const end = screen.getByLabelText("Al")
    expect(start).toHaveAttribute("min", "2026-01-01")
    expect(end).toHaveAttribute("max", "2026-12-31")

    await userEvent.type(start, "2026-12-14")
    await userEvent.type(end, "2027-01-08")

    expect(
      screen.getByText("Las fechas deben estar dentro de la gestión 2026.")
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Crear y completar" })
    ).toBeDisabled()
  })

  it("lets a future month of the gestión through", async () => {
    renderDialog()

    await userEvent.type(screen.getByLabelText("Del"), "2026-11-02")
    await userEvent.type(screen.getByLabelText("Al"), "2026-11-27")

    expect(
      screen.getByRole("button", { name: "Crear y completar" })
    ).toBeEnabled()
  })

  describe("with the trimesters configured", () => {
    beforeEach(() => {
      trimesters.data = CONFIGURED
    })

    it("picks the trimester that holds the start day", async () => {
      renderDialog()

      await userEvent.type(screen.getByLabelText("Del"), "2026-06-01")
      await userEvent.type(screen.getByLabelText("Al"), "2026-06-26")
      await userEvent.click(
        screen.getByRole("button", { name: "Crear y completar" })
      )

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          trimester: 2,
          period_start: "2026-06-01",
          period_end: "2026-06-26",
        }),
        expect.anything()
      )
    })

    it("marks the dates when they leave the trimester", async () => {
      renderDialog()

      await userEvent.type(screen.getByLabelText("Del"), "2026-08-24")
      await userEvent.type(screen.getByLabelText("Al"), "2026-09-04")

      expect(
        screen.getByText(
          "Las fechas deben estar dentro del 2do trimestre (18/05/2026 al 28/08/2026)."
        )
      ).toBeInTheDocument()
      expect(screen.getByLabelText("Al")).toHaveAttribute(
        "aria-invalid",
        "true"
      )
      expect(
        screen.getByRole("button", { name: "Crear y completar" })
      ).toBeDisabled()
    })
  })

  it("keeps today's behaviour when no trimester is configured", async () => {
    renderDialog()

    await userEvent.type(screen.getByLabelText("Del"), "2026-06-01")
    await userEvent.type(screen.getByLabelText("Al"), "2026-06-26")
    await userEvent.click(
      screen.getByRole("button", { name: "Crear y completar" })
    )

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({ trimester: 1 }),
      expect.anything()
    )
  })

  it("shows under the field what the API rejected", async () => {
    mutate.mockImplementation((_payload, options) =>
      options.onError(
        new AxiosError("400", AxiosError.ERR_BAD_REQUEST, undefined, null, {
          status: 400,
          statusText: "",
          headers: {},
          config: {},
          data: {
            message: "Hay datos inválidos.",
            details: [
              { field: "planNumber", message: "Debe ser como máximo 12." },
            ],
          },
        } as AxiosResponse)
      )
    )
    renderDialog()

    await userEvent.type(screen.getByLabelText("Del"), "2026-06-01")
    await userEvent.type(screen.getByLabelText("Al"), "2026-06-26")
    await userEvent.click(
      screen.getByRole("button", { name: "Crear y completar" })
    )

    expect(
      await screen.findByText("Debe ser como máximo 12.")
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Plan Nº")).toHaveAttribute(
      "aria-invalid",
      "true"
    )
  })
})
