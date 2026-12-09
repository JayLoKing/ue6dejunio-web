import { isAxiosError } from "axios"
import type { FieldValues, Path, UseFormSetError } from "react-hook-form"

/** Un campo que la API rechazó, tal como lo manda en `details` (`{ field, message }`). */
export interface ApiFieldError {
  field: string
  message: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null

/**
 * Los campos rechazados de un cuerpo de error de la API. Sólo cuentan los que traen campo y
 * mensaje escritos: un detalle vacío no tiene nada que marcar ni que decir.
 */
export const fieldErrorsFromBody = (data: unknown): ApiFieldError[] => {
  if (!isRecord(data) || !Array.isArray(data.details)) return []
  return data.details.flatMap((detail: unknown) => {
    if (!isRecord(detail)) return []
    const field = typeof detail.field === "string" ? detail.field.trim() : ""
    const message =
      typeof detail.message === "string" ? detail.message.trim() : ""
    return field && message ? [{ field, message }] : []
  })
}

/** Los campos rechazados de un error cualquiera; vacío si no es una respuesta de la API. */
export const apiFieldErrors = (error: unknown): ApiFieldError[] =>
  isAxiosError(error) ? fieldErrorsFromBody(error.response?.data) : []

/**
 * El mensaje que la API escribió en `message`, si lo hay. Sirve para dejar escrito junto a la acción
 * lo que el cartel ya dijo, p. ej. por qué un borrado se rechazó con 409.
 */
export const apiErrorMessage = (error: unknown): string | null => {
  if (!isAxiosError(error)) return null
  const data: unknown = error.response?.data
  if (!isRecord(data) || typeof data.message !== "string") return null
  return data.message.trim() || null
}

/**
 * La forma comparable de un nombre de campo. La API nombra los campos como los tiene en Java
 * (`lastNames`) o como viajan en el JSON (`period_start`), y el formulario usa el suyo: sin
 * guiones bajos y en minúsculas, `period_start` y `periodStart` son el mismo. De una ruta anidada
 * (`request.birthDate`) cuenta el último segmento, que es el que nombra el campo.
 */
const comparable = (field: string): string =>
  (field.split(".").pop() ?? field).replace(/_/g, "").toLowerCase()

/**
 * Marca en el formulario los campos que la API rechazó, para que el mensaje quede debajo del
 * campo equivocado y no sólo en el cartel. `fields` son los nombres del formulario que pueden
 * recibir un error; lo que la API nombre fuera de esa lista se deja al cartel.
 *
 * Devuelve si marcó algún campo. El foco va al primero.
 */
export function applyServerFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[]
): boolean {
  const byComparable = new Map(
    fields.map((name) => [comparable(name), name] as const)
  )
  let marked = 0
  for (const { field, message } of apiFieldErrors(error)) {
    const name = byComparable.get(comparable(field))
    if (!name) continue
    setError(name, { type: "server", message }, { shouldFocus: marked === 0 })
    marked += 1
  }
  return marked > 0
}
