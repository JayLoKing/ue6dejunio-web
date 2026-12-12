import {
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query"
import { toast } from "sonner"

import { RiskService } from "../services/riskService"
import type { StudentRisk } from "../types/risk"
import { describeRun } from "../utils/runSummary"

/**
 * Everything the panel reads, under one root key.
 *
 * A run over one subject moves rows that the course listing and the student view are also
 * showing, so a write invalidates the root rather than the exact key it touched. Three lists of
 * the same predictions where one is stale is worse than one refetch.
 */
const RISK_KEY = "risk"

function useInvalidateRisk() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: [RISK_KEY] })
  }
}

const classGroupRiskKey = (classGroupId: string, trimester: number) => [
  RISK_KEY,
  "class-group",
  classGroupId,
  trimester,
]

export function useClassGroupRisk(
  classGroupId: string | null | undefined,
  trimester: number
) {
  return useQuery({
    queryKey: classGroupRiskKey(classGroupId ?? "", trimester),
    queryFn: classGroupId
      ? () => RiskService.byClassGroup(classGroupId, trimester)
      : skipToken,
  })
}

/** Several queries read as one; module-level so `combine` keeps its identity across renders. */
function combineRiskQueries(results: UseQueryResult<StudentRisk[]>[]) {
  return {
    data: results.map((r) => r.data),
    isPending: results.some((r) => r.isPending),
    isError: results.some((r) => r.isError),
  }
}

/**
 * The predictions of several class groups in one trimester, one query each, under the single
 * hook's keys so the risk panel and the dashboard share their cache.
 */
export function useClassGroupsRisk(classGroupIds: string[], trimester: number) {
  return useQueries({
    queries: classGroupIds.map((classGroupId) => ({
      queryKey: classGroupRiskKey(classGroupId, trimester),
      queryFn: () => RiskService.byClassGroup(classGroupId, trimester),
    })),
    combine: combineRiskQueries,
  })
}

export function useCourseRisk(
  courseId: string | null | undefined,
  trimester: number
) {
  return useQuery({
    queryKey: [RISK_KEY, "course", courseId ?? "", trimester],
    queryFn: courseId
      ? () => RiskService.byCourse(courseId, trimester)
      : skipToken,
  })
}

/**
 * One course in one trimester, shaped for the PDC wizard. Under the root key, so a run or an
 * attend elsewhere refreshes what the teacher is planning from.
 */
export function useCoursePlanningRisk(
  courseId: string | null | undefined,
  trimester: number
) {
  return useQuery({
    queryKey: [RISK_KEY, "planning", courseId ?? "", trimester],
    queryFn: courseId
      ? () => RiskService.coursePlanning(courseId, trimester)
      : skipToken,
  })
}

/**
 * The school-wide list. Director only.
 *
 * @param academicYearId the row id of the gestión, not the calendar year — it is what the endpoint
 *   filters on, and `usePredictYearRisk` below is the one that takes the year itself.
 */
export function useInstitutionRisk(
  academicYearId: number | null | undefined,
  trimester: number,
  places: number
) {
  return useQuery({
    queryKey: [
      RISK_KEY,
      "institution",
      academicYearId ?? "",
      trimester,
      places,
    ],
    queryFn: academicYearId
      ? () => RiskService.institution(academicYearId, trimester, places)
      : skipToken,
  })
}

/**
 * The Director's school-wide risk table: one row per course of the gestión.
 *
 * @param academicYearId the row id of the gestión, not the calendar year.
 */
export function useRiskCourseSummary(
  academicYearId: number | null | undefined,
  trimester: number
) {
  return useQuery({
    queryKey: [RISK_KEY, "course-summary", academicYearId ?? "", trimester],
    queryFn: academicYearId
      ? () => RiskService.courseSummary(academicYearId, trimester)
      : skipToken,
  })
}

export function usePredictClassGroupRisk() {
  const invalidate = useInvalidateRisk()
  return useMutation({
    mutationFn: (v: { classGroupId: string; trimester: number }) =>
      RiskService.predictClassGroup(v.classGroupId, v.trimester),
    onSuccess: (summary) => {
      const { tone, message } = describeRun(summary)
      toast[tone](message)
      invalidate()
    },
  })
}

/** The sweep over the whole gestión. The Director's, and slow: it runs the model school-wide. */
export function usePredictYearRisk() {
  const invalidate = useInvalidateRisk()
  return useMutation({
    mutationFn: (v: { academicYear: number; trimester: number }) =>
      RiskService.predictYear(v.academicYear, v.trimester),
    onSuccess: (summary) => {
      const { tone, message } = describeRun(summary)
      toast[tone](message)
      invalidate()
    },
  })
}

export function useMarkRiskAttended() {
  const invalidate = useInvalidateRisk()
  return useMutation({
    mutationFn: (v: { id: string; attended: boolean }) =>
      RiskService.markAttended(v.id, v.attended),
    onSuccess: (_prediction, v) => {
      toast.success(
        v.attended ? "Marcado como atendido." : "Marcado como pendiente."
      )
      invalidate()
    },
  })
}
