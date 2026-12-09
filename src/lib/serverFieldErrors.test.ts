import { AxiosError, type AxiosResponse } from "axios"
import { describe, expect, it, vi } from "vitest"

import {
  apiErrorMessage,
  apiFieldErrors,
  applyServerFieldErrors,
} from "./serverFieldErrors"

const rejected = (status: number, data: unknown): AxiosError =>
  new AxiosError(
    "Request failed",
    AxiosError.ERR_BAD_REQUEST,
    undefined,
    null,
    {
      status,
      statusText: "",
      data,
      headers: {},
      config: {},
    } as AxiosResponse
  )

describe("apiFieldErrors", () => {
  it("lee los pares campo/mensaje del cuerpo de la API", () => {
    const error = rejected(400, {
      details: [
        { field: "phone", message: "Teléfono inválido." },
        { field: "", message: "Sin campo." },
        { field: "names", message: " " },
        "basura",
      ],
    })

    expect(apiFieldErrors(error)).toEqual([
      { field: "phone", message: "Teléfono inválido." },
    ])
  })

  it("devuelve una lista vacía para lo que no es un error de la API", () => {
    expect(apiFieldErrors(new Error("x"))).toEqual([])
    expect(apiFieldErrors(rejected(502, "Bad Gateway"))).toEqual([])
    expect(apiFieldErrors(undefined)).toEqual([])
  })
})

describe("applyServerFieldErrors", () => {
  it("marca el campo del formulario aunque la API lo nombre en snake_case", () => {
    const setError = vi.fn()
    const error = rejected(400, {
      details: [
        { field: "period_start", message: "Fuera del trimestre." },
        { field: "lastNames", message: "Muy largo." },
      ],
    })

    const marked = applyServerFieldErrors(error, setError, [
      "periodStart",
      "last_names",
    ])

    expect(marked).toBe(true)
    expect(setError).toHaveBeenCalledWith(
      "periodStart",
      { type: "server", message: "Fuera del trimestre." },
      { shouldFocus: true }
    )
    expect(setError).toHaveBeenCalledWith(
      "last_names",
      { type: "server", message: "Muy largo." },
      { shouldFocus: false }
    )
  })

  it("ignora los campos que el formulario no tiene y avisa que no marcó nada", () => {
    const setError = vi.fn()
    const error = rejected(400, {
      details: [{ field: "roleId", message: "Rol inválido." }],
    })

    expect(applyServerFieldErrors(error, setError, ["phone"])).toBe(false)
    expect(setError).not.toHaveBeenCalled()
  })

  it("se queda con el último segmento de una ruta anidada", () => {
    const setError = vi.fn()
    const error = rejected(400, {
      details: [{ field: "request.birthDate", message: "Fecha inválida." }],
    })

    expect(applyServerFieldErrors(error, setError, ["birthDate"])).toBe(true)
    expect(setError).toHaveBeenCalledWith(
      "birthDate",
      { type: "server", message: "Fecha inválida." },
      { shouldFocus: true }
    )
  })
})

describe("apiErrorMessage", () => {
  it("reads the message the API wrote", () => {
    expect(
      apiErrorMessage(rejected(409, { message: "  Tiene historial.  " }))
    ).toBe("Tiene historial.")
  })

  it("answers null without a usable message", () => {
    expect(apiErrorMessage(rejected(409, { message: "  " }))).toBeNull()
    expect(apiErrorMessage(rejected(502, "Bad Gateway"))).toBeNull()
    expect(apiErrorMessage(new Error("x"))).toBeNull()
  })
})
