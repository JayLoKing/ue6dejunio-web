import { describe, expect, it } from "vitest"

import {
  pdcPeriodError,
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
