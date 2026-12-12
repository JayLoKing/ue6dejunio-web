import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import type { Pdc } from "../types"

const plan = vi.hoisted(
  () =>
    ({
      id: "p-1",
      courseId: "c-12",
      courseName: 'Quinto "B"',
      planNumber: 4,
      trimester: 2,
      periodStart: "2026-08-03",
      periodEnd: "2026-09-04",
      status: "Draft",
      holisticObjective: null,
      finalProduct: null,
      bibliography: null,
      reviewObservations: null,
      subjects: [],
    }) as unknown as Pdc
)

const idle = { mutate: vi.fn(), isPending: false }

vi.mock("../hooks/usePdc", () => ({
  usePdcDetail: () => ({ data: plan, isLoading: false }),
  useUpdatePdc: () => idle,
  useWritePdcSubject: () => idle,
  usePdcAction: () => ({ publish: idle }),
}))
vi.mock("@/features/institution/hooks/useInstitution", () => ({
  useInstitution: () => ({ data: undefined }),
}))
vi.mock("@/features/courses/hooks/useCourses", () => ({
  useCourseStudents: () => ({ data: undefined }),
}))
vi.mock("@/features/adaptation/hooks/useAdaptations", () => ({
  useAdaptationList: () => ({ data: undefined }),
  useCreateAdaptation: () => idle,
  useUpdateAdaptation: () => idle,
  useDeleteAdaptation: () => idle,
}))
// The sheet has its own tests; here it only has to be there.
vi.mock("./PdcDocumentPanel", () => ({
  PdcDocumentPanel: () => <div data-testid="document-panel" />,
}))
vi.mock("./PdcRiskHintsPanel", () => ({
  PdcRiskHintsPanel: ({
    courseId,
    defaultTrimester,
  }: {
    courseId: string
    defaultTrimester: number
  }) => (
    <div data-testid="risk-hints">
      {courseId}/{defaultTrimester}
    </div>
  ),
}))

import { PdcWizard } from "./PdcWizard"

describe("PdcWizard", () => {
  it("shows the planning data for the plan's own course and trimester", () => {
    render(<PdcWizard planId="p-1" onClose={vi.fn()} />)

    expect(screen.getByTestId("risk-hints")).toHaveTextContent("c-12/2")
    expect(screen.getByTestId("document-panel")).toBeInTheDocument()
  })
})
