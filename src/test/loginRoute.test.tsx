/**
 * The login page copy. Lives outside `src/routes` on purpose: the router plugin reads every file
 * there as a route.
 */
import { render, screen } from "@testing-library/react"
import type { ComponentType } from "react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<object>()),
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="#">{children}</a>
  ),
}))
vi.mock("@/features/auth/components/LoginForm", () => ({
  LoginForm: () => <form aria-label="login" />,
}))

import { Route } from "@/routes/auth/login"

describe("login page", () => {
  it("tells the user which credentials to use", () => {
    const Page = Route.options.component as ComponentType
    render(<Page />)

    expect(screen.getByText("Ingresa a tu cuenta")).toBeInTheDocument()
    expect(
      screen.getByText(
        "Ingresa con las credenciales que te llegaron a tu correo cuando el Director te registró en el sistema."
      )
    ).toBeInTheDocument()
  })
})
