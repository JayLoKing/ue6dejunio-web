import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ManualEnrollForm } from "./ManualEnrollForm"

vi.mock("../hooks/useEnroll", () => ({
  useEnrollSingle: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

describe("ManualEnrollForm validation timing", () => {
  it("reports a required field left empty as soon as it is left", async () => {
    render(<ManualEnrollForm courseId="1" onSuccess={vi.fn()} />)

    await userEvent.click(screen.getByLabelText("Código RUDE"))
    expect(screen.queryByText("RUDE requerido")).not.toBeInTheDocument()

    await userEvent.tab()

    expect(await screen.findByText("RUDE requerido")).toBeInTheDocument()
  })

  describe("birth date", () => {
    afterEach(() => vi.useRealTimers())

    it("refuses an age outside 4 to 25 as soon as the field is left", async () => {
      vi.useFakeTimers({ toFake: ["Date"] })
      vi.setSystemTime(new Date(2026, 11, 8, 10, 0))
      render(<ManualEnrollForm courseId="1" onSuccess={vi.fn()} />)

      await userEvent.type(
        screen.getByLabelText("Fecha de nacimiento"),
        "1990-05-05"
      )
      await userEvent.tab()

      expect(
        await screen.findByText("La edad debe estar entre 4 y 25 años")
      ).toBeInTheDocument()
    })
  })
})
