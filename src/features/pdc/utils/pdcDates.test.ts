import { describe, expect, it } from "vitest"

import {
  changedPeriod,
  pdcPeriodError,
  pdcTrimesterError,
  trimesterContaining,
  progressDateBounds,
  progressDateError,
} from "./pdcDates"

describe("pdcPeriodError", () => {
  it("accepts a period inside the gestión, future months included", () => {
    expect(pdcPeriodError(2026, "2026-11-02", "2026-11-27")).toBeNull()
  })

  it("waits until both dates are typed", () => {
    expect(pdcPeriodError(2026, "2026-11-02", "")).toBeNull()
  })

  it("refuses a start after the end", () => {
    expect(pdcPeriodError(2026, "2026-11-27", "2026-11-02")).toBe(
      "El inicio no puede ser posterior al fin."
    )
  })

  it("refuses a date outside the gestión's calendar year", () => {
    const msg = "Las fechas deben estar dentro de la gestión 2026."
    expect(pdcPeriodError(2026, "1999-03-01", "2026-03-31")).toBe(msg)
    expect(pdcPeriodError(2026, "2026-12-14", "2027-01-08")).toBe(msg)
  })

  it("skips the year check while the gestión is unknown", () => {
    expect(pdcPeriodError(null, "1999-03-01", "1999-03-31")).toBeNull()
  })
})

describe("progressDateError", () => {
  const today = "2026-12-08"

  it("accepts a day between the plan's start and today", () => {
    expect(progressDateError("2026-11-10", "2026-11-02", today)).toBeNull()
    expect(progressDateError(today, "2026-11-02", today)).toBeNull()
  })

  it("leaves an empty date alone: the API dates it today", () => {
    expect(progressDateError("", "2026-11-02", today)).toBeNull()
  })

  it("refuses a day that has not come yet", () => {
    expect(progressDateError("2026-12-09", "2026-11-02", today)).toBe(
      "La fecha del avance no puede ser futura."
    )
  })

  it("refuses a day before the plan starts", () => {
    expect(progressDateError("2026-10-30", "2026-11-02", today)).toBe(
      "La fecha del avance no puede ser anterior al inicio del PDC."
    )
  })

  it("refuses a day past the plan's gestión", () => {
    expect(progressDateError("2027-01-04", "2026-11-02", "2027-01-10")).toBe(
      "La fecha del avance debe estar dentro de la gestión 2026."
    )
  })
})

describe("progressDateBounds", () => {
  it("runs from the plan's start to today, capped at the year's end", () => {
    expect(progressDateBounds("2026-11-02", "2026-12-08")).toEqual({
      min: "2026-11-02",
      max: "2026-12-08",
    })
    expect(progressDateBounds("2026-11-02", "2027-01-10")).toEqual({
      min: "2026-11-02",
      max: "2026-12-31",
    })
  })
})

const PERIODS = [
  { trimester: 1, startDate: "2026-02-02", endDate: "2026-05-15" },
  { trimester: 2, startDate: "2026-05-18", endDate: "2026-08-28" },
  { trimester: 3, startDate: "2026-08-31", endDate: "2026-12-04" },
]

describe("trimesterContaining", () => {
  it("finds the trimester whose range holds the day, edges included", () => {
    expect(trimesterContaining(PERIODS, "2026-05-18")?.trimester).toBe(2)
    expect(trimesterContaining(PERIODS, "2026-05-15")?.trimester).toBe(1)
    expect(trimesterContaining(PERIODS, "2026-12-04")?.trimester).toBe(3)
  })

  it("finds nothing for a day between trimesters, an empty day or no periods", () => {
    expect(trimesterContaining(PERIODS, "2026-05-16")).toBeUndefined()
    expect(trimesterContaining(PERIODS, "")).toBeUndefined()
    expect(trimesterContaining([], "2026-03-02")).toBeUndefined()
  })
})

describe("pdcTrimesterError", () => {
  it("accepts a period inside the trimester", () => {
    expect(pdcTrimesterError(PERIODS[1], "2026-06-01", "2026-06-26")).toBeNull()
  })

  it("names the trimester and its days when a date falls outside", () => {
    const msg =
      "Las fechas deben estar dentro del 2do trimestre (18/05/2026 al 28/08/2026)."
    expect(pdcTrimesterError(PERIODS[1], "2026-05-11", "2026-06-05")).toBe(msg)
    expect(pdcTrimesterError(PERIODS[1], "2026-08-24", "2026-09-04")).toBe(msg)
  })

  it("leaves the check to the API when the trimester is not configured", () => {
    expect(pdcTrimesterError(undefined, "2026-05-11", "2026-06-05")).toBeNull()
  })

  it("waits until both dates are typed", () => {
    expect(pdcTrimesterError(PERIODS[1], "2026-01-05", "")).toBeNull()
  })
})

describe("changedPeriod", () => {
  const stored = { periodStart: "2026-06-01", periodEnd: "2026-06-26" }

  it("sends nothing when the period was not touched", () => {
    expect(changedPeriod(stored, "2026-06-01", "2026-06-26")).toEqual({})
  })

  it("sends both days when either one changed", () => {
    expect(changedPeriod(stored, "2026-06-01", "2026-06-30")).toEqual({
      period_start: "2026-06-01",
      period_end: "2026-06-30",
    })
    expect(changedPeriod(stored, "2026-06-02", "2026-06-26")).toEqual({
      period_start: "2026-06-02",
      period_end: "2026-06-26",
    })
  })
})
