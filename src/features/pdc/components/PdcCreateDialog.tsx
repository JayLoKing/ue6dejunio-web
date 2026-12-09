import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  useAcademicYears,
  useTrimesters,
} from "@/features/catalog/hooks/useCatalog"
import { activeAcademicYear } from "@/features/catalog/utils/activeAcademicYear"
import { yearBoundsIso } from "@/lib/dates"
import { apiFieldErrors } from "@/lib/serverFieldErrors"

import { useCreatePdc } from "../hooks/usePdc"
import type { Pdc } from "../types"
import {
  dayMonthYear,
  pdcPeriodError,
  pdcTrimesterError,
  trimesterContaining,
} from "../utils/pdcDates"

/** The fields the API may name in `details`, in the form it sends them, mapped to this dialog's. */
type ServerField = "planNumber" | "trimester" | "periodStart" | "periodEnd"

const SERVER_FIELDS: Readonly<Record<string, ServerField>> = {
  plannumber: "planNumber",
  trimester: "trimester",
  periodstart: "periodStart",
  periodend: "periodEnd",
}

/** What the API rejected per field, keyed by this dialog's field; snake_case and camelCase alike. */
const serverFieldMessages = (
  error: unknown
): Partial<Record<ServerField, string>> => {
  const messages: Partial<Record<ServerField, string>> = {}
  for (const { field, message } of apiFieldErrors(error)) {
    const name = SERVER_FIELDS[field.replace(/_/g, "").toLowerCase()]
    if (name && !messages[name]) messages[name] = message
  }
  return messages
}

export interface PdcCreateDialogProps {
  open: boolean
  /** The courses the teacher may plan for. A homeroom teacher usually has one. */
  courses: { id: string; name: string }[]
  onClose: () => void
  /** Handed the plan once it exists, so the caller can walk straight into the steps. */
  onCreated: (plan: Pdc) => void
}

/**
 * Opens a month's plan and nothing more. Everything else — the objective, each subject, the
 * closing — is filled through the steps, because the plan has to exist before its subject blocks
 * can be written into.
 */
export function PdcCreateDialog({
  open,
  courses,
  onClose,
  onCreated,
}: PdcCreateDialogProps) {
  const create = useCreatePdc()
  // The dialog mounts before the courses have been fetched, so the initial state cannot hold the
  // first one. Picked stays empty until the teacher chooses; the fallback answers meanwhile, which
  // is what a teacher with a single course expects to find already selected.
  const [picked, setPicked] = useState("")
  const courseId = picked || (courses[0]?.id ?? "")
  const [pickedTrimester, setPickedTrimester] = useState("")
  const [planNumber, setPlanNumber] = useState("1")
  const [periodStart, setPeriodStart] = useState("")
  const [periodEnd, setPeriodEnd] = useState("")
  const [serverErrors, setServerErrors] = useState<
    Partial<Record<ServerField, string>>
  >({})

  // A teacher plans in the active gestión only. The page has already fetched the years, so this
  // reads the cache rather than asking again.
  const activeYear = activeAcademicYear(useAcademicYears().data)
  const year = activeYear?.year ?? null
  const bounds = year === null ? undefined : yearBoundsIso(year)

  // The trimester calendar of that gestión. The API refuses a period outside the chosen trimester,
  // so the dialog proposes the trimester that holds the start day and checks the range before
  // sending. With no trimester configured it behaves as before: first trimester, range left to the
  // API.
  const periods = useTrimesters(activeYear?.id).data
  const configured = periods ?? []
  const autoTrimester = trimesterContaining(configured, periodStart)
  const trimester = pickedTrimester || String(autoTrimester?.trimester ?? 1)
  const trimesterPeriod = configured.find(
    (p) => String(p.trimester) === trimester
  )

  const periodError =
    pdcPeriodError(year, periodStart, periodEnd) ??
    pdcTrimesterError(trimesterPeriod, periodStart, periodEnd)

  /** Editing a field clears what the API said about it: the message described the old value. */
  const clearServerError = (field: ServerField) =>
    setServerErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })

  const valid =
    courseId !== "" &&
    periodStart !== "" &&
    periodEnd !== "" &&
    periodError === null

  const submit = () =>
    create.mutate(
      {
        id_course: courseId,
        plan_number: Number(planNumber),
        trimester: Number(trimester),
        period_start: periodStart,
        period_end: periodEnd,
      },
      {
        onSuccess: onCreated,
        // The interceptor already toasted; what the API rejected per field stays under that field.
        onError: (error) => setServerErrors(serverFieldMessages(error)),
      }
    )

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nuevo plan del mes</DialogTitle>
          <DialogDescription>
            Se abrirá un bloque por cada materia del curso. Los completas uno
            tras otro, dentro del mismo plan.
          </DialogDescription>
        </DialogHeader>

        <Field>
          <FieldLabel htmlFor="pdc-course">Curso</FieldLabel>
          <Select value={courseId} onValueChange={setPicked}>
            <SelectTrigger id="pdc-course">
              <SelectValue placeholder="Selecciona el curso" />
            </SelectTrigger>
            <SelectContent>
              {courses.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field data-invalid={Boolean(serverErrors.trimester) || undefined}>
            <FieldLabel htmlFor="pdc-trimester">Trimestre</FieldLabel>
            <Select
              value={trimester}
              onValueChange={(value) => {
                setPickedTrimester(value)
                clearServerError("trimester")
              }}
            >
              <SelectTrigger
                id="pdc-trimester"
                aria-invalid={Boolean(serverErrors.trimester) || undefined}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1ro</SelectItem>
                <SelectItem value="2">2do</SelectItem>
                <SelectItem value="3">3ro</SelectItem>
              </SelectContent>
            </Select>
            {serverErrors.trimester ? (
              <FieldError>{serverErrors.trimester}</FieldError>
            ) : trimesterPeriod ? (
              <FieldDescription>
                {`Del ${dayMonthYear(trimesterPeriod.startDate)} al ${dayMonthYear(trimesterPeriod.endDate)}`}
              </FieldDescription>
            ) : null}
          </Field>
          <Field data-invalid={Boolean(serverErrors.planNumber) || undefined}>
            <FieldLabel htmlFor="pdc-number">Plan Nº</FieldLabel>
            <Input
              id="pdc-number"
              type="number"
              min={1}
              max={12}
              value={planNumber}
              aria-invalid={Boolean(serverErrors.planNumber) || undefined}
              onChange={(e) => {
                setPlanNumber(e.target.value)
                clearServerError("planNumber")
              }}
            />
            {serverErrors.planNumber ? (
              <FieldError>{serverErrors.planNumber}</FieldError>
            ) : null}
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field
            data-invalid={
              Boolean(periodError || serverErrors.periodStart) || undefined
            }
          >
            <FieldLabel htmlFor="pdc-start">Del</FieldLabel>
            <Input
              id="pdc-start"
              type="date"
              min={bounds?.min}
              max={bounds?.max}
              value={periodStart}
              aria-invalid={
                Boolean(periodError || serverErrors.periodStart) || undefined
              }
              onChange={(e) => {
                setPeriodStart(e.target.value)
                // A new start proposes its own trimester again; a choice made for the old one
                // would keep pointing at a range the new day may not fall in.
                setPickedTrimester("")
                clearServerError("periodStart")
              }}
            />
            {serverErrors.periodStart ? (
              <FieldError>{serverErrors.periodStart}</FieldError>
            ) : null}
          </Field>
          <Field
            data-invalid={
              Boolean(periodError || serverErrors.periodEnd) || undefined
            }
          >
            <FieldLabel htmlFor="pdc-end">Al</FieldLabel>
            <Input
              id="pdc-end"
              type="date"
              min={bounds?.min}
              max={bounds?.max}
              value={periodEnd}
              aria-invalid={
                Boolean(periodError || serverErrors.periodEnd) || undefined
              }
              onChange={(e) => {
                setPeriodEnd(e.target.value)
                clearServerError("periodEnd")
              }}
            />
            {serverErrors.periodEnd ? (
              <FieldError>{serverErrors.periodEnd}</FieldError>
            ) : null}
          </Field>
        </div>
        {periodError ? (
          <p role="alert" className="text-xs text-destructive">
            {periodError}
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="bg-brand text-brand-foreground hover:bg-brand/90"
            disabled={!valid || create.isPending}
            onClick={submit}
          >
            {create.isPending ? "Creando…" : "Crear y completar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
