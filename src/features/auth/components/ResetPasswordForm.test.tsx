import type { ReactNode } from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ResetPasswordForm } from "./ResetPasswordForm"

const mutateAsync = vi.hoisted(() => vi.fn())

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#">{children}</a>,
}))

vi.mock("../hooks/usePasswordRecovery", () => ({
  useResetPassword: () => ({ mutateAsync, isPending: false }),
}))

beforeEach(() => {
  mutateAsync.mockReset()
  mutateAsync.mockResolvedValue(undefined)
})

describe("ResetPasswordForm", () => {
  it("resets with the new password stripped of every space", async () => {
    render(<ResetPasswordForm token="tok-1" />)

    await userEvent.type(
      screen.getByLabelText("Nueva contraseña"),
      " Docente **7"
    )
    await userEvent.type(
      screen.getByLabelText("Confirmar contraseña"),
      "Docente**7 "
    )
    await userEvent.click(
      screen.getByRole("button", { name: /restablecer contraseña/i })
    )

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        token: "tok-1",
        newPassword: "Docente**7",
      })
    )
  })
})
