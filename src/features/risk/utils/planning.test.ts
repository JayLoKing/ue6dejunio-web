import { describe, expect, it } from "vitest"

import { dimensionLabel, formatPercent } from "./planning"

describe("planning helpers", () => {
  it("names the four dimensions in Spanish", () => {
    expect(
      ["BEING", "KNOWING", "DOING", "DECIDING"].map(dimensionLabel)
    ).toEqual(["Ser", "Saber", "Hacer", "Decidir"])
    expect(dimensionLabel("FEELING")).toBe("FEELING")
  })

  it("writes a percentage with a decimal comma and no trailing zero", () => {
    expect(formatPercent(61.25)).toBe("61,3 %")
    expect(formatPercent(40)).toBe("40 %")
    expect(formatPercent(null)).toBe("—")
  })
})
