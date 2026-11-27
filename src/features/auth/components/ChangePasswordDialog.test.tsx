import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ChangePasswordDialog } from "./ChangePasswordDialog"

const mutateAsync = vi.hoisted(() => vi.fn())

vi.mock("../hooks/useChangePassword", () => ({
  useChangePassword: () => ({ mutateAsync, isPending: false }),
}))

beforeEach(() => {
  mutateAsync.mockReset()
  mutateAsync.mockResolvedValue(undefined)
})

describe("ChangePasswordDialog", () => {
  it("sends both passwords stripped of every space", async () => {
    render(<ChangePasswordDialog open />)

    await userEvent.type(screen.getByLabelText("Contraseña actual"), " temp 1 ")
    await userEvent.type(
      screen.getByLabelText("Nueva contraseña"),
      "Docente **7"
    )
    await userEvent.type(
      screen.getByLabelText("Confirmar contraseña"),
      "Docente** 7"
    )
    await userEvent.click(
      screen.getByRole("button", { name: /actualizar y cerrar sesión/i })
    )

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        currentPassword: "temp1",
        newPassword: "Docente**7",
      })
    )
  })

  it("shows the no-whitespace rule in the checklist", () => {
    render(<ChangePasswordDialog open />)

    expect(screen.getByText("Sin espacios")).toBeInTheDocument()
  })
})
