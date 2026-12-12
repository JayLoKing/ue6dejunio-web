import { useState } from "react"
import { ChevronDownIcon } from "lucide-react"

import { TrimesterSelect } from "@/components/shared/TrimesterSelect"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { useCoursePlanningRisk } from "@/features/risk/hooks/useRisk"
import type {
  CoursePlanningRisk,
  PlanningDimension,
} from "@/features/risk/types/risk"
import {
  RISK_TEXT_CLASS,
  riskLevelLabel,
  riskLevelTone,
} from "@/features/risk/utils/riskLevel"
import { dimensionLabel, formatPercent } from "@/features/risk/utils/planning"

export interface PdcRiskHintsPanelProps {
  courseId: string
  /** The plan's own trimester; the teacher can look at another one without touching the plan. */
  defaultTrimester: number
}

const NOTE =
  "El modelo solo emite una alerta. Tú interpretas estos datos y decides qué priorizar en el plan."

/**
 * What the risk model says about the plan's course, beside the form that plans it.
 *
 * Read-only on purpose: it informs the plan and is never written into it, so the printed document
 * stays the teacher's own. The model alerts; the teacher interprets and decides.
 */
export function PdcRiskHintsPanel({
  courseId,
  defaultTrimester,
}: PdcRiskHintsPanelProps) {
  const [open, setOpen] = useState(true)
  const [trimester, setTrimester] = useState(defaultTrimester)
  const planning = useCoursePlanningRisk(courseId, trimester)

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-md border bg-card text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-3">
        <CollapsibleTrigger className="flex items-center gap-2 font-semibold">
          <ChevronDownIcon
            aria-hidden
            className={cn(
              "size-4 transition-transform",
              open ? "" : "-rotate-90"
            )}
          />
          Datos para la planificación
        </CollapsibleTrigger>
        {open ? (
          <TrimesterSelect
            value={trimester}
            onChange={setTrimester}
            showRange={false}
          />
        ) : null}
      </div>

      <CollapsibleContent className="flex flex-col gap-4 border-t p-3">
        <PlanningBody
          isLoading={planning.isLoading}
          isError={planning.isError}
          data={planning.data}
        />
        <p className="text-xs text-muted-foreground italic">{NOTE}</p>
      </CollapsibleContent>
    </Collapsible>
  )
}

interface PlanningBodyProps {
  isLoading: boolean
  isError: boolean
  data: CoursePlanningRisk | undefined
}

function PlanningBody({ isLoading, isError, data }: PlanningBodyProps) {
  if (isLoading) {
    return (
      <div
        className="flex flex-col gap-2"
        aria-label="Cargando datos de riesgo"
      >
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-10 w-2/3" />
      </div>
    )
  }

  // Checked before the empty cases: a request that never arrived must not read as a course where
  // nobody is at risk.
  if (isError || !data) {
    return (
      <p className="text-destructive">
        No se pudieron cargar los datos de riesgo del curso. Reintenta en un
        momento.
      </p>
    )
  }

  const hasPredictions = data.enrolled - data.unpredicted > 0

  if (!hasPredictions) {
    return (
      <p className="text-muted-foreground">
        Aún no hay predicciones para este trimestre; el Director o el docente
        pueden generarlas desde Riesgo académico.
      </p>
    )
  }

  return (
    <>
      <BandCounts data={data} />
      <DimensionBars
        dimensions={data.dimensions}
        weakest={data.weakestDimension}
      />
      <p>
        Asistencia del curso:{" "}
        <span className="font-semibold">
          {formatPercent(data.attendancePct)}
        </span>
      </p>
      <FlaggedStudents data={data} />
    </>
  )
}

function BandCounts({ data }: { data: CoursePlanningRisk }) {
  const bands = [
    { key: "RiesgoCritico", count: data.critical },
    { key: "EnRiesgo", count: data.atRisk },
    { key: "SinRiesgo", count: data.safe },
    { key: "Sobresaliente", count: data.outstanding },
  ]

  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {bands.map(({ key, count }) => (
        <div
          key={key}
          data-testid={`band-${key}`}
          className="rounded-md border bg-muted/30 p-2"
        >
          <dt className="text-xs text-muted-foreground">
            {riskLevelLabel(key)}
          </dt>
          <dd className={cn("text-lg", RISK_TEXT_CLASS[riskLevelTone(key)])}>
            {count}
          </dd>
        </div>
      ))}
      <div
        data-testid="band-unpredicted"
        className="rounded-md border bg-muted/30 p-2"
      >
        <dt className="text-xs text-muted-foreground">Sin predicción</dt>
        <dd className="text-lg text-muted-foreground">{data.unpredicted}</dd>
      </div>
    </dl>
  )
}

interface DimensionBarsProps {
  dimensions: PlanningDimension[]
  weakest: string | null
}

/** One bar per dimension. The value is always written next to it: colour alone says nothing. */
function DimensionBars({ dimensions, weakest }: DimensionBarsProps) {
  if (dimensions.length === 0) return null

  return (
    <ul className="flex flex-col gap-2" aria-label="Promedio por dimensión">
      {dimensions.map(({ dimension, averagePct }) => {
        const isWeakest = dimension === weakest
        const width = Math.max(0, Math.min(100, averagePct ?? 0))
        return (
          <li
            key={dimension}
            data-testid={`dimension-${dimension}`}
            data-weakest={isWeakest ? "true" : "false"}
            className="grid grid-cols-[5rem_1fr_auto] items-center gap-2"
          >
            <span className={cn(isWeakest && "font-semibold")}>
              {dimensionLabel(dimension)}
            </span>
            <span
              aria-hidden
              className="h-2.5 overflow-hidden rounded-full bg-muted"
            >
              <span
                className={cn(
                  "block h-full rounded-full",
                  isWeakest ? "bg-amber-500" : "bg-brand/60"
                )}
                style={{ width: `${width}%` }}
              />
            </span>
            <span
              className={cn(
                "text-right tabular-nums",
                isWeakest && "font-semibold text-amber-600 dark:text-amber-400"
              )}
            >
              {formatPercent(averagePct)}
              {isWeakest ? " · más baja" : ""}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function FlaggedStudents({ data }: { data: CoursePlanningRisk }) {
  if (data.students.length === 0) {
    return (
      <p className="text-muted-foreground">
        Ningún estudiante con alerta en este trimestre.
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-2" aria-label="Estudiantes con alerta">
      {data.students.map((student) => (
        <li key={student.studentId} className="rounded-md border p-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-medium">{student.studentName}</span>
            <span className={RISK_TEXT_CLASS[riskLevelTone(student.riskLevel)]}>
              {riskLevelLabel(student.riskLevel)}
            </span>
            <span className="text-xs text-muted-foreground">
              Asistencia: {formatPercent(student.attendancePct)}
            </span>
          </div>
          <ul className="mt-1 flex flex-col text-xs text-muted-foreground">
            {student.subjects.map((subject) => (
              <li key={subject.classGroupId}>
                {subject.weakestDimension
                  ? `${subject.subjectName} — ${dimensionLabel(subject.weakestDimension)} ${formatPercent(subject.weakestPct)}`
                  : subject.subjectName}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
