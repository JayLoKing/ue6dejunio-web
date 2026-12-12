const DIMENSION_LABELS: Record<string, string> = {
  BEING: "Ser",
  KNOWING: "Saber",
  DOING: "Hacer",
  DECIDING: "Decidir",
}

/** The dimension in the school's words; one this build does not know comes back verbatim. */
export function dimensionLabel(dimension: string): string {
  return DIMENSION_LABELS[dimension] ?? dimension
}

const PERCENT = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 1 })

/**
 * A percentage the way a teacher writes it: "61,2 %", "40 %". Null is "—", not "0 %": a dimension
 * nobody was marked in has no average, and printing zero would read as a course that failed it.
 */
export function formatPercent(value: number | null | undefined): string {
  return value == null ? "—" : `${PERCENT.format(value)} %`
}
