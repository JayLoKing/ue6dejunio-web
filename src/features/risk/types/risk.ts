/**
 * The four categories the model was trained on, spelled the way it spells them.
 *
 * Not translated at the boundary. The API keeps the model's vocabulary on purpose so these four
 * words live in one place; translating them here would put them back in two, and a model retrained
 * with a fifth category would fall silently through the mapping instead of showing up unknown.
 *
 * Declared worst first, matching the enum on the API side.
 */
export const RISK_LEVELS = [
  "RiesgoCritico",
  "EnRiesgo",
  "SinRiesgo",
  "Sobresaliente",
] as const

export type RiskLevel = (typeof RISK_LEVELS)[number]

/**
 * One standing prediction, carrying the two names that make it readable.
 *
 * `riskLevel` is typed loosely on purpose: the API can answer a category this build has not been
 * taught, and a narrow type would make that a parse error rather than a row that says so.
 *
 * @see StudentRiskResponse on the API side
 */
export interface StudentRisk {
  id: string
  studentId: string
  studentName: string
  classGroupId: string
  subjectName: string
  trimester: number
  riskLevel: RiskLevel | (string & {})
  /** Probability of failing the subject, stored 0 to 1. */
  pFail: number
  pOutstanding: number
  attended: boolean
  predictedAt: string
}

/**
 * One place on the school-wide risk list.
 *
 * Deliberately not a `StudentRisk`. That one is a prediction and its two names, one row per
 * subject; this is a student, their classroom and the single subject that put them on the list.
 * Sharing a type between the two would give every screen a shape whose meaning changes with the
 * scope it asked for.
 *
 * `predictionId` is what the attend action would write against: attending is per prediction, not
 * per screen.
 *
 * @see InstitutionRiskEntryResponse on the API side
 */
export interface InstitutionRiskEntry {
  position: number
  predictionId: string
  studentId: string
  fullName: string
  courseId: string
  gradeName: string
  parallelName: string
  classGroupId: string
  subjectName: string
  riskLevel: RiskLevel | (string & {})
  /** Probability of failing that subject, stored 0 to 1. */
  pFail: number
  attended: boolean
}

/**
 * What a write answers with. No names: whoever marked the prediction had it on screen already.
 *
 * @see RiskPredictionResponse on the API side
 */
export interface RiskPrediction {
  id: string
  studentId: string
  classGroupId: string
  trimester: number
  riskLevel: RiskLevel | (string & {})
  pFail: number
  pOutstanding: number
  attended: boolean
  predictedAt: string
}

/**
 * One row of the Director's course-wide risk table (`GET /risk/course-summary`).
 *
 * The five bands count students, not predictions: the model files one row per subject, so a
 * student failing three subjects is one student, counted once, in whichever band matches their
 * worst prediction.
 *
 * `unpredicted` is how much of the course roll the sweep has not reached yet. It exists so a
 * reader can tell an unswept classroom from a genuinely safe one.
 *
 * Do not derive the enrolment by adding the five together. They usually sum to the roll but are
 * not guaranteed to: a withdrawn student keeps their predictions after leaving the roll, and
 * `unpredicted` is floored at zero rather than going negative. Read the enrolment off the matching
 * `CourseAcademicSummary.students` instead.
 *
 * @see CourseRiskSummaryResponse on the API side
 */
export interface CourseRiskSummary {
  courseId: string
  gradeName: string
  parallelName: string
  critical: number
  atRisk: number
  safe: number
  outstanding: number
  unpredicted: number
}

/**
 * What a run did, so the caller can tell "nothing to predict" from "nothing happened".
 *
 * @see RiskRunResponse on the API side
 */
export interface RunSummary {
  considered: number
  /** Students missing a mark in at least one dimension. Normal early in a trimester, not a failure. */
  skipped: number
  predicted: number
  changed: number
}

/** The four dimensions a mark is split into, spelled as the API spells them. */
export type Dimension = "BEING" | "KNOWING" | "DOING" | "DECIDING"

/**
 * How one dimension sits across the course, as a percentage of its maximum.
 *
 * `averagePct` is null when no prediction carried a mark in that dimension: "no data" is not 0 %.
 */
export interface PlanningDimension {
  dimension: Dimension | (string & {})
  averagePct: number | null
}

/** One subject behind a flagged student, and the dimension that pulls it down the most. */
export interface PlanningSubject {
  classGroupId: string
  subjectName: string
  riskLevel: RiskLevel | (string & {})
  weakestDimension: Dimension | (string & {}) | null
  weakestPct: number | null
}

/** A student the model flagged, in the band of their worst subject. */
export interface PlanningStudent {
  studentId: string
  studentName: string
  riskLevel: RiskLevel | (string & {})
  attendancePct: number | null
  subjects: PlanningSubject[]
}

/**
 * What a teacher reads while writing a PDC: how the course stands in one trimester.
 *
 * The bands count students, folded into their worst prediction, the same rule as
 * `CourseRiskSummary`. The dimension figures are what the model was fed, not the consolidated
 * marks, so they explain the alert rather than restate the report card.
 *
 * Predictions exist when `enrolled - unpredicted > 0`; that is what tells "nobody flagged" apart
 * from "nothing predicted yet".
 *
 * @see CoursePlanningRiskResponse on the API side
 */
export interface CoursePlanningRisk {
  courseId: string
  trimester: number
  enrolled: number
  critical: number
  atRisk: number
  safe: number
  outstanding: number
  unpredicted: number
  attendancePct: number | null
  dimensions: PlanningDimension[]
  weakestDimension: Dimension | (string & {}) | null
  students: PlanningStudent[]
}
