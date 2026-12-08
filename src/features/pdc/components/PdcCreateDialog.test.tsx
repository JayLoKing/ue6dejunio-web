import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

const mutate = vi.hoisted(() => vi.fn())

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
}))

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
})
