import { useMemo, useState, type ReactNode } from "react"
import { Loader2Icon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { DataTablePagination } from "@/components/shared/DataTablePagination"
import { TrimesterSelect } from "@/components/shared/TrimesterSelect"
import { qualitativeBandOf, statusClassName, statusOf } from "@/lib/grading"

import { useCentralizer } from "../hooks/useGradebook"
import { subjectColumnsOf } from "../utils/subjectColumns"
import type { StudentSummary } from "../types"

export interface CentralizerTableProps {
  courseId: string
  /** Opcional: render del nombre del estudiante (p. ej. link a su detalle). */
  renderStudent?: (row: StudentSummary) => ReactNode
  /**
   * La hoja de un docente técnico: sólo sus materias. La API deja el promedio general en null —es de
   * todas las materias—, así que no se muestran el promedio, la situación ni los contadores que
   * salen de él: un 0.00 y un "Reprobado" armados sobre un null dirían algo que nadie calculó.
   */
  subjectOnly?: boolean
}

export function CentralizerTable({
  courseId,
  renderStudent,
  subjectOnly = false,
}: CentralizerTableProps) {
  const [trimester, setTrimester] = useState(1)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const query = useMemo(
    () => ({ offset: page, limit, sort: "asc" as const }),
    [page, limit]
  )
  const { data, isLoading, isFetching } = useCentralizer(
    courseId,
    trimester,
    query
  )

  const rows = useMemo<StudentSummary[]>(() => data?.content ?? [], [data])
  const subjects = useMemo(() => subjectColumnsOf(rows), [rows])

  const columnCount = subjects.length + (subjectOnly ? 1 : 3)

  const counters = useMemo(() => {
    let passed = 0
    let failed = 0
    for (const r of rows) {
      if (statusOf(Number(r.generalAverage)) === "APROBADO") passed++
      else failed++
    }
    return { passed, failed }
  }, [rows])

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Trimestre</span>
          <TrimesterSelect
            value={trimester}
            onChange={(t) => {
              setTrimester(t)
              setPage(1)
            }}
          />
        </div>
        {subjectOnly ? null : (
          <div className="flex items-center gap-2 text-sm">
            <Badge variant="secondary">{counters.passed} aprobados</Badge>
            <Badge variant="outline" className="text-destructive">
              {counters.failed} reprobados
            </Badge>
          </div>
        )}
      </div>

      <div className="min-w-0 overflow-hidden rounded-md border bg-card">
        <ScrollArea className="w-full whitespace-nowrap">
          <table className="w-max border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 min-w-[16rem] border-r border-b bg-muted px-3 py-2 text-left font-medium shadow-[2px_0_0_0_var(--border)]">
                  Estudiante
                </th>
                {subjects.map((s) => (
                  <th
                    key={s.classGroupId}
                    title={s.subjectName}
                    className="h-44 min-w-12 border-r border-b bg-muted/50 px-1 py-2 align-bottom font-medium"
                  >
                    <div className="mx-auto flex h-full items-end justify-center">
                      <span className="max-h-40 rotate-180 leading-tight break-words whitespace-normal [writing-mode:vertical-rl]">
                        {s.subjectName}
                      </span>
                    </div>
                  </th>
                ))}
                {subjectOnly ? null : (
                  <>
                    <th className="min-w-24 border-r border-b bg-brand/10 px-3 py-2 text-center font-semibold text-brand">
                      PROM.
                    </th>
                    <th className="min-w-32 border-b bg-muted/50 px-3 py-2 text-center font-medium">
                      Situación
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={columnCount}
                    className="px-3 py-6 text-center text-muted-foreground"
                  >
                    <Loader2Icon className="mx-auto size-4 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columnCount}
                    className="px-3 py-6 text-center text-muted-foreground"
                  >
                    Sin datos.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => {
                  const rowBg = idx % 2 === 0 ? "bg-card" : "bg-muted"
                  const avg = Number(r.generalAverage)
                  const status = statusOf(avg)
                  const qualitative = qualitativeBandOf(avg)
                  const byId = new Map(
                    r.subjects.map((s) => [s.classGroupId, s])
                  )
                  return (
                    <tr key={r.courseEnrollmentId} className="border-t">
                      <td
                        className={cn(
                          "sticky left-0 z-10 min-w-[16rem] border-r px-3 py-2 font-medium shadow-[2px_0_0_0_var(--border)]",
                          rowBg
                        )}
                      >
                        {renderStudent ? renderStudent(r) : r.fullName}
                      </td>
                      {subjects.map((s) => {
                        const cell = byId.get(s.classGroupId)
                        return (
                          <td
                            key={s.classGroupId}
                            className={cn(
                              "border-r px-2 py-2 text-center",
                              rowBg
                            )}
                          >
                            {cell?.graded ? Number(cell.total).toFixed(1) : "—"}
                          </td>
                        )
                      })}
                      {subjectOnly ? null : (
                        <>
                          <td className="border-r bg-brand/5 px-3 py-2 text-center font-semibold text-brand">
                            {avg.toFixed(2)}
                          </td>
                          <td className={cn("px-3 py-2 text-center", rowBg)}>
                            <Badge
                              className={cn("gap-1", statusClassName(status))}
                            >
                              {status === "APROBADO" ? "Aprobado" : "Reprobado"}{" "}
                              · {qualitative.code}
                            </Badge>
                          </td>
                        </>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <DataTablePagination
        page={data?.page != null ? data.page + 1 : page}
        pageSize={limit}
        total={data?.total ?? 0}
        totalPages={data?.totalPages ?? 1}
        isFetching={isFetching}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setLimit(s)
          setPage(1)
        }}
      />
    </div>
  )
}
