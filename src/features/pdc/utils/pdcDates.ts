import { todayIso, yearBoundsIso } from "@/lib/dates"

/**
 * Why a plan's period cannot be saved, or `null` when it can. Mirrors the API: both days inside the
 * gestión's calendar year, start not after end. Future months are fine — a plan is written before
 * the month it covers. The trimester's own range is left to the API: no screen that opens a plan
 * has the trimester calendar loaded, and fetching it only for this would be one more request.
 * A `null` year (gestión not loaded yet) skips the year check.
 */
export function pdcPeriodError(
  year: number | null,
  start: string,
  end: string
): string | null {
  if (start === "" || end === "") return null
  if (start > end) return "El inicio no puede ser posterior al fin."
  if (year !== null) {
    const { min, max } = yearBoundsIso(year)
    if (start < min || end > max) {
      return `Las fechas deben estar dentro de la gestión ${year}.`
    }
  }
  return null
}

/** The gestión a plan belongs to, read from its own start: a plan never spans two years. */
export const planYear = (periodStart: string): number =>
  Number(periodStart.slice(0, 4))

/**
 * Why a progress day cannot be reported, or `null` when it can. Progress is what was already done,
 * so not after today; and it belongs to the plan, so not before the plan starts nor past its
 * gestión. An empty day is fine: the API dates the entry today.
 */
export function progressDateError(
  date: string,
  periodStart: string,
  today: string = todayIso()
): string | null {
  if (date === "") return null
  if (date > today) return "La fecha del avance no puede ser futura."
  if (date < periodStart) {
    return "La fecha del avance no puede ser anterior al inicio del PDC."
  }
  const year = planYear(periodStart)
  if (date > yearBoundsIso(year).max) {
    return `La fecha del avance debe estar dentro de la gestión ${year}.`
  }
  return null
}

/** The days the progress picker offers: from the plan's start to today, within its gestión. */
export function progressDateBounds(
  periodStart: string,
  today: string = todayIso()
): { min: string; max: string } {
  const yearEnd = yearBoundsIso(planYear(periodStart)).max
  return { min: periodStart, max: today < yearEnd ? today : yearEnd }
}
