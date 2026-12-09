import { describe, expect, it } from "vitest"

import {
  birthDateBounds,
  birthDateError,
  importableBirthDate,
} from "./birthDate"

const today = "2026-12-08"

describe("birthDateError", () => {
  it("accepts an age between 4 and 25 full years, both ends included", () => {
    expect(birthDateError("2022-12-08", today)).toBeNull()
    expect(birthDateError("2000-12-09", today)).toBeNull()
    expect(birthDateError("2014-06-15", today)).toBeNull()
  })

  it("refuses today and any later day", () => {
    const msg = "La fecha de nacimiento debe ser pasada"
    expect(birthDateError(today, today)).toBe(msg)
    expect(birthDateError("2999-01-01", today)).toBe(msg)
  })

  it("refuses a child under 4 and someone 26 or older", () => {
    const msg = "La edad debe estar entre 4 y 25 años"
    expect(birthDateError("2022-12-09", today)).toBe(msg)
    expect(birthDateError("2000-12-08", today)).toBe(msg)
    expect(birthDateError("1999-01-01", today)).toBe(msg)
  })

  it("leaves a malformed value to the format check", () => {
    expect(birthDateError("08/12/2020", today)).toBeNull()
  })
})

describe("birthDateBounds", () => {
  it("spans the oldest and youngest birth days still allowed", () => {
    expect(birthDateBounds(today)).toEqual({
      min: "2000-12-09",
      max: "2022-12-08",
    })
  })
})

describe("importableBirthDate", () => {
  it("keeps a past real date", () => {
    expect(importableBirthDate("2018-03-05", today)).toBe("2018-03-05")
  })

  it("drops today, a future day and a day that does not exist", () => {
    expect(importableBirthDate(today, today)).toBeUndefined()
    expect(importableBirthDate("2027-01-01", today)).toBeUndefined()
    expect(importableBirthDate("2015-02-31", today)).toBeUndefined()
    expect(importableBirthDate("05/03/2014", today)).toBeUndefined()
  })

  it("keeps an old date: the age rule is not the import's to apply", () => {
    expect(importableBirthDate("1990-04-02", today)).toBe("1990-04-02")
  })

  it("answers nothing for no date", () => {
    expect(importableBirthDate(undefined, today)).toBeUndefined()
  })
})
