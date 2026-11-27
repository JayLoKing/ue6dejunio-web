import type { ReactNode } from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { LoginForm } from "./LoginForm"

const mutateAsync = vi.hoisted(() => vi.fn())

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#">{children}</a>,
}))

vi.mock("../hooks/useLogin", () => ({
  useLogin: () => ({ mutateAsync, isPending: false }),
}))

beforeEach(() => {
  mutateAsync.mockReset()
  mutateAsync.mockResolvedValue(undefined)
})

describe("LoginForm validation timing", () => {
  it("reports an invalid email as soon as the field is left", async () => {
    render(<LoginForm />)

    await userEvent.type(screen.getByLabelText("Correo"), "not-an-email")
    expect(screen.queryByText("Correo inválido")).not.toBeInTheDocument()

    await userEvent.tab()

    expect(await screen.findByText("Correo inválido")).toBeInTheDocument()
  })
})

describe("LoginForm password", () => {
  it("signs in with the password stripped of every space", async () => {
    render(<LoginForm />)

    await userEvent.type(screen.getByLabelText("Correo"), "ana@ue6.bo")
    await userEvent.type(
      screen.getByLabelText("Contraseña", { selector: "input" }),
      " cla ve1 "
    )
    await userEvent.click(screen.getByRole("button", { name: /ingresar/i }))

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        email: "ana@ue6.bo",
        password: "clave1",
      })
    )
  })
})
