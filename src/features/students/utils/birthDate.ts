import { addDaysIso, fullYearsAt, minusYearsIso, todayIso } from "@/lib/dates"

/** Edad de un estudiante de la unidad, en años cumplidos a hoy: espejo de la regla de la API. */
export const MIN_STUDENT_AGE = 4
export const MAX_STUDENT_AGE = 25

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Por qué una fecha de nacimiento no vale, o `null` si vale. La aplican la inscripción manual y la
 * edición de la ficha; la importación masiva (PDF del SIE o planilla) no pasa por aquí, para no
 * frenar una nómina entera por un dato viejo. Un valor con otro formato lo rechaza el chequeo de
 * formato del esquema, no este.
 */
export function birthDateError(
  iso: string,
  today: string = todayIso()
): string | null {
  if (!ISO_DATE.test(iso)) return null
  if (iso >= today) return "La fecha de nacimiento debe ser pasada"
  const age = fullYearsAt(iso, today)
  if (age < MIN_STUDENT_AGE || age > MAX_STUDENT_AGE) {
    return `La edad debe estar entre ${MIN_STUDENT_AGE} y ${MAX_STUDENT_AGE} años`
  }
  return null
}

/** El rango que le queda al selector de fecha: del nacido hace 25 años y un día menos hasta hace 4. */
export function birthDateBounds(today: string = todayIso()): {
  min: string
  max: string
} {
  return {
    min: addDaysIso(minusYearsIso(today, MAX_STUDENT_AGE + 1), 1),
    max: minusYearsIso(today, MIN_STUDENT_AGE),
  }
}
