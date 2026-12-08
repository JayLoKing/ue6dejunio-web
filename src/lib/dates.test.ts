import { afterEach, describe, expect, it, vi } from "vitest"

import { addDaysIso, fullYearsAt, minusYearsIso, todayIso } from "./dates"

describe("todayIso", () => {
  afterEach(() => vi.useRealTimers())

  // 23:30 in Bolivia is already tomorrow in UTC; the calendar day must stay local.
  it("reads the local calendar day, not the UTC one", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 11, 8, 23, 30))
    expect(todayIso()).toBe("2026-12-08")
  })
})

describe("addDaysIso", () => {
  it("crosses month and year boundaries", () => {
    expect(addDaysIso("2026-04-30", 1)).toBe("2026-05-01")
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01")
    expect(addDaysIso("2026-01-01", -1)).toBe("2025-12-31")
  })
})

describe("minusYearsIso", () => {
  it("keeps the day, clamping a 29 February into a common year", () => {
    expect(minusYearsIso("2026-12-08", 4)).toBe("2022-12-08")
    expect(minusYearsIso("2028-02-29", 1)).toBe("2027-02-28")
  })
})

describe("fullYearsAt", () => {
  it("counts a year only once the birthday has arrived", () => {
    expect(fullYearsAt("2022-12-08", "2026-12-08")).toBe(4)
    expect(fullYearsAt("2022-12-09", "2026-12-08")).toBe(3)
    expect(fullYearsAt("2001-01-01", "2026-12-31")).toBe(25)
  })
})
