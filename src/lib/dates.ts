/**
 * Calendar days as `yyyy-MM-dd` strings, built field by field in local time.
 *
 * <p>`new Date("2026-02-01")` is UTC midnight, which in Bolivia is still the day before, and
 * `toISOString` reports the UTC day, which late at night is already tomorrow. Every helper here
 * goes through `new Date(y, m, d)` instead, so the day the user sees is the day the code compares.
 * In this format text order is date order, so callers compare the strings directly.
 */

const pad = (n: number): string => String(n).padStart(2, "0")

export const isoOf = (year: number, month: number, day: number): string =>
  `${year}-${pad(month)}-${pad(day)}`

const isoOfDate = (d: Date): string =>
  isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate())

const partsOf = (iso: string): [number, number, number] => {
  const [y, m, d] = iso.split("-").map(Number)
  return [y, m, d]
}

/**
 * Whether `iso` is a `yyyy-MM-dd` day that exists: "2015-02-31" has the shape and no day. Built
 * back through `new Date`, which rolls an impossible day into the next month, so a round trip that
 * changes the text means the day was not there.
 */
export const isCalendarIso = (iso: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  const [y, m, d] = partsOf(iso)
  return isoOfDate(new Date(y, m - 1, d)) === iso
}

/**
 * "2026-03-01" → "01/03", read from the text. Through `new Date(iso)` it would be UTC midnight,
 * the previous day in Bolivia. Anything that is not a `yyyy-MM-dd` day comes back as it was.
 */
export const dayMonthOf = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const [, month, day] = iso.split("-")
  return `${day}/${month}`
}

/** Today in local time. */
export const todayIso = (): string => isoOfDate(new Date())

/** The day `days` after (or before, when negative) `iso`. */
export const addDaysIso = (iso: string, days: number): string => {
  const [y, m, d] = partsOf(iso)
  return isoOfDate(new Date(y, m - 1, d + days))
}

/** Same day `years` earlier; a 29 February lands on the 28th of a common year. */
export const minusYearsIso = (iso: string, years: number): string => {
  const [y, m, d] = partsOf(iso)
  const target = y - years
  const lastDay = new Date(target, m, 0).getDate()
  return isoOf(target, m, Math.min(d, lastDay))
}

/** Whole years lived from `birthIso` to `atIso`: the year counts once the birthday arrives. */
export const fullYearsAt = (birthIso: string, atIso: string): number => {
  const [by, bm, bd] = partsOf(birthIso)
  const [ay, am, ad] = partsOf(atIso)
  const beforeBirthday = am < bm || (am === bm && ad < bd)
  return ay - by - (beforeBirthday ? 1 : 0)
}

/** First and last day of a calendar year, for a gestión's bounds. */
export const yearBoundsIso = (year: number): { min: string; max: string } => ({
  min: isoOf(year, 1, 1),
  max: isoOf(year, 12, 31),
})
