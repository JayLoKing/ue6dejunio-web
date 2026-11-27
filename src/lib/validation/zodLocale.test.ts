import { describe, expect, it } from "vitest"
import { z } from "zod"

/**
 * El idioma lo pone `zodLocale`, cargado en `main.tsx` y en el setup de las pruebas. Sin él, zod
 * v4 contesta en inglés ("Too big: expected string to have <=3 characters") en cada regla que no
 * trae su propio mensaje.
 */
describe("los mensajes de zod", () => {
  it("salen en castellano cuando la regla no trae mensaje", () => {
    const result = z.string().max(3).safeParse("abcd")

    expect(result.success).toBe(false)
    const message = result.error?.issues[0].message ?? ""
    expect(message).toMatch(/demasiado grande/i)
    expect(message).not.toMatch(/too big/i)
  })

  it("dejan ganar al mensaje propio de la regla", () => {
    const result = z.string().max(3, "Máximo 3 letras.").safeParse("abcd")

    expect(result.error?.issues[0].message).toBe("Máximo 3 letras.")
  })
})
