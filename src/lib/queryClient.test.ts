import { AxiosError, type AxiosResponse } from "axios"
import { describe, expect, it } from "vitest"

import { queryClient, shouldRetryQuery } from "./queryClient"

const failedWith = (status: number): AxiosError =>
  new AxiosError(
    `Request failed with status code ${status}`,
    AxiosError.ERR_BAD_REQUEST,
    undefined,
    null,
    { status, statusText: "", data: {}, headers: {} } as AxiosResponse
  )

describe("shouldRetryQuery", () => {
  /**
   * Un 4xx es una respuesta, no un tropiezo: repetir el pedido trae la misma. Y un 429 repetido
   * gasta el cupo que se acaba de agotar, que es justo lo que hizo caer la hoja de notas.
   */
  it.each([400, 401, 403, 404, 409, 429])("no repite un %i", (status) => {
    expect(shouldRetryQuery(0, failedWith(status))).toBe(false)
  })

  it("repite una vez un error del servidor", () => {
    expect(shouldRetryQuery(0, failedWith(503))).toBe(true)
    expect(shouldRetryQuery(1, failedWith(503))).toBe(false)
  })

  /** Sin respuesta (red caída, servidor que no contesta) no hay estado que mirar. */
  it("repite una vez lo que falló sin respuesta", () => {
    const network = new AxiosError("Network Error", AxiosError.ERR_NETWORK)

    expect(shouldRetryQuery(0, network)).toBe(true)
    expect(shouldRetryQuery(1, network)).toBe(false)
  })

  it("repite una vez un error que no viene de axios", () => {
    expect(shouldRetryQuery(0, new Error("boom"))).toBe(true)
    expect(shouldRetryQuery(1, new Error("boom"))).toBe(false)
  })

  it("es la política de las queries del cliente", () => {
    expect(queryClient.getDefaultOptions().queries?.retry).toBe(
      shouldRetryQuery
    )
  })
})
