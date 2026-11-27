import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ErrorFallback } from "./ErrorFallback"

const FRIENDLY =
  "Algo salió mal al mostrar esta pantalla. Recarga la página; si vuelve a pasar, comunícate con el Director."

describe("ErrorFallback", () => {
  /**
   * Lo que llega acá es cualquier error de JavaScript, casi siempre en inglés ("Cannot read
   * properties of undefined"). Eso no le dice nada a quien usa el sistema.
   */
  it("dice en castellano qué pasó y qué hacer, sin el texto en inglés a la vista", () => {
    render(
      <ErrorFallback
        error={new TypeError("Cannot read properties of undefined")}
      />
    )

    expect(screen.getByText(FRIENDLY)).toBeInTheDocument()
    expect(
      screen.getByText("Cannot read properties of undefined")
    ).not.toBeVisible()
  })

  it("deja leer el detalle técnico a quien lo abre", async () => {
    render(<ErrorFallback error={new Error("boom")} />)

    await userEvent.click(screen.getByText("Detalle técnico"))

    expect(screen.getByText("boom")).toBeVisible()
  })

  it("sin un mensaje no muestra el detalle técnico", () => {
    render(<ErrorFallback error="algo raro" />)

    expect(screen.getByText(FRIENDLY)).toBeInTheDocument()
    expect(screen.queryByText("Detalle técnico")).not.toBeInTheDocument()
  })

  it("reintenta con el reset que recibe", async () => {
    const reset = vi.fn()
    render(<ErrorFallback error={new Error("boom")} reset={reset} />)

    await userEvent.click(screen.getByRole("button", { name: /reintentar/i }))

    expect(reset).toHaveBeenCalledOnce()
  })
})
