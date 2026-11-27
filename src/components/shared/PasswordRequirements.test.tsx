import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PasswordRequirements } from "./PasswordRequirements"

describe("PasswordRequirements", () => {
  it("lists the no-whitespace rule with the others", () => {
    render(<PasswordRequirements value="" />)

    expect(screen.getByText("Sin espacios")).toBeInTheDocument()
    expect(screen.getAllByRole("listitem")).toHaveLength(6)
  })

  it("turns the no-whitespace rule red when the value holds a space", () => {
    const { rerender } = render(<PasswordRequirements value="Abc1!xyz" />)
    expect(screen.getByText("Sin espacios")).toHaveClass("text-success")

    rerender(<PasswordRequirements value="Abc1! xyz" />)
    expect(screen.getByText("Sin espacios")).not.toHaveClass("text-success")
  })
})
