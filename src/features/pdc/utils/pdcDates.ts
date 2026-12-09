import { todayIso, yearBoundsIso } from "@/lib/dates"

/**
 * Why a plan's period cannot be saved, or `null` when it can. Mirrors the API: both days inside the
 * gestión's calendar year, start not after end. Future months are fine — a plan is written before
 * the month it covers. The trimester's own range is checked apart, by `pdcTrimesterError`, because
 * only the create dialog loads the trimester calendar. A `null` year (gestión not loaded yet)
 * skips the year check.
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

/** A configured trimester: its number and the days it covers, as ISO dates. */
export interface TrimesterRange {
  trimester: number
  startDate: string
  endDate: string
}

/** The trimester whose days hold `date`, edges included; none for an empty day or a gap. */
export function trimesterContaining<T extends TrimesterRange>(
  periods: readonly T[],
  date: string
): T | undefined {
  if (date === "") return undefined
  return periods.find((p) => p.startDate <= date && date <= p.endDate)
}

const ORDINALS: Readonly<Record<number, string>> = {
  1: "1ro",
  2: "2do",
  3: "3ro",
}

/** "2026-05-18" → "18/05/2026", the way the school writes a day. */
export const dayMonthYear = (iso: string): string =>
  iso.split("-").reverse().join("/")

/**
 * Why a plan's period does not fit its trimester, or `null` when it does. Mirrors the API, which
 * refuses a period outside the configured trimester. An unconfigured trimester (`undefined`) is
 * left to the API, as before the calendar was loaded here.
 */
export function pdcTrimesterError(
  period: TrimesterRange | undefined,
  start: string,
  end: string
): string | null {
  if (!period || start === "" || end === "") return null
  if (start >= period.startDate && end <= period.endDate) return null
  const ordinal = ORDINALS[period.trimester] ?? `${period.trimester}º`
  return `Las fechas deben estar dentro del ${ordinal} trimestre (${dayMonthYear(period.startDate)} al ${dayMonthYear(period.endDate)}).`
}

/**
 * The period part of a plan update: both days when either changed, nothing otherwise. The API
 * re-checks the period against the trimester calendar whenever it arrives, so resending an
 * untouched period could refuse a save that only edits the objective — a calendar edited after the
 * plan was written would block it.
 */
export function changedPeriod(
  stored: { periodStart: string; periodEnd: string },
  start: string,
  end: string
): { period_start?: string; period_end?: string } {
  if (start === stored.periodStart && end === stored.periodEnd) return {}
  return { period_start: start, period_end: end }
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
