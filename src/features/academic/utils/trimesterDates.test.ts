import { describe, expect, it } from "vitest"

import { trimesterDateBounds, trimesterDateError } from "./trimesterDates"

const t1 = { trimester: 1, startDate: "2026-02-02", endDate: "2026-05-15" }
const t2 = { trimester: 2, startDate: "2026-05-25", endDate: "2026-08-28" }
const t3 = { trimester: 3, startDate: "2026-09-07", endDate: "2026-12-04" }

describe("trimesterDateError", () => {
  it("accepts dates inside the year and between the neighbours, even future ones", () => {
    expect(
      trimesterDateError(2026, 2, "2026-05-18", "2026-09-01", [t1, t3])
    ).toBeNull()
  })

  it("waits until both dates are typed", () => {
    expect(trimesterDateError(2026, 1, "", "2026-05-15", [])).toBeNull()
  })

  it("refuses a start after the end", () => {
    expect(trimesterDateError(2026, 1, "2026-05-15", "2026-02-02", [])).toBe(
      "El inicio no puede ser posterior al fin."
    )
  })

  it("refuses a date outside the gestión's calendar year", () => {
    const msg = "Las fechas deben estar dentro de la gestión 2026."
    expect(trimesterDateError(2026, 1, "1999-02-01", "2026-05-15", [])).toBe(
      msg
    )
    expect(trimesterDateError(2026, 3, "2026-09-07", "2027-01-10", [])).toBe(
      msg
    )
  })

  it("refuses a start on or before the end of a lower trimester", () => {
    expect(
      trimesterDateError(2026, 2, "2026-05-15", "2026-08-28", [t1, t3])
    ).toBe("Debe empezar después de que termine el 1er trimestre.")
  })

  it("refuses an end on or after the start of a higher trimester", () => {
    expect(
      trimesterDateError(2026, 2, "2026-05-25", "2026-09-07", [t1, t3])
    ).toBe("Debe terminar antes de que empiece el 3er trimestre.")
  })

  it("ignores its own saved period when checking the order", () => {
    expect(
      trimesterDateError(2026, 2, "2026-05-20", "2026-08-30", [t1, t2, t3])
    ).toBeNull()
  })
})

describe("trimesterDateBounds", () => {
  it("narrows the year to the gap left by the neighbours", () => {
    expect(trimesterDateBounds(2026, 2, [t1, t2, t3])).toEqual({
      min: "2026-05-16",
      max: "2026-09-06",
    })
  })

  it("is the whole year when no neighbour is configured", () => {
    expect(trimesterDateBounds(2026, 1, [])).toEqual({
      min: "2026-01-01",
      max: "2026-12-31",
    })
  })
})
