import { addDaysIso, yearBoundsIso } from "@/lib/dates"

/** Lo que el chequeo necesita de un período: su número y sus fechas. */
export interface PeriodDates {
  trimester: number
  startDate: string
  endDate: string
}

export const TRIMESTER_ORDINAL: Record<number, string> = {
  1: "1er",
  2: "2do",
  3: "3er",
}

const ordinalOf = (t: number): string => TRIMESTER_ORDINAL[t] ?? `${t}º`

/** Los otros trimestres de la gestión, sin el período que se está editando. */
const neighbours = (trimester: number, periods: readonly PeriodDates[]) => ({
  lower: periods.filter((p) => p.trimester < trimester),
  higher: periods.filter((p) => p.trimester > trimester),
})

/**
 * El rango que le queda a un trimestre: dentro del año calendario de la gestión, después del fin de
 * cualquier trimestre anterior y antes del inicio de cualquier posterior. Va a los `min`/`max` del
 * input, que sólo guían el selector; la regla la aplica `trimesterDateError`.
 */
export function trimesterDateBounds(
  year: number,
  trimester: number,
  periods: readonly PeriodDates[]
): { min: string; max: string } {
  const { lower, higher } = neighbours(trimester, periods)
  let { min, max } = yearBoundsIso(year)
  for (const p of lower) {
    const after = addDaysIso(p.endDate, 1)
    if (after > min) min = after
  }
  for (const p of higher) {
    const before = addDaysIso(p.startDate, -1)
    if (before < max) max = before
  }
  return { min, max }
}

/**
 * Por qué no se pueden guardar estas fechas, o `null` si se puede. Espeja la regla de la API: el año
 * calendario de la gestión y el orden entre trimestres. Las fechas futuras valen: el Director arma
 * el calendario antes de que empiece. `year` nulo (gestión aún sin cargar) omite el chequeo del año.
 */
export function trimesterDateError(
  year: number | null,
  trimester: number,
  start: string,
  end: string,
  periods: readonly PeriodDates[]
): string | null {
  if (start === "" || end === "") return null
  if (start > end) return "El inicio no puede ser posterior al fin."
  if (year !== null) {
    const { min, max } = yearBoundsIso(year)
    if (start < min || end > max) {
      return `Las fechas deben estar dentro de la gestión ${year}.`
    }
  }
  const { lower, higher } = neighbours(trimester, periods)
  const blockingLower = lower.find((p) => start <= p.endDate)
  if (blockingLower) {
    return `Debe empezar después de que termine el ${ordinalOf(blockingLower.trimester)} trimestre.`
  }
  const blockingHigher = higher.find((p) => end >= p.startDate)
  if (blockingHigher) {
    return `Debe terminar antes de que empiece el ${ordinalOf(blockingHigher.trimester)} trimestre.`
  }
  return null
}
