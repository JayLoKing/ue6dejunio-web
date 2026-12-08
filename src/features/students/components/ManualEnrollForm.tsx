import { useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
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
  studentPayloadSchema,
  type StudentFormValues,
} from "../models/schemas/student-schemas"
import { useEnrollSingle } from "../hooks/useEnroll"
import { birthDateBounds } from "../utils/birthDate"
import type { EnrollResponse } from "../models/response/enroll-response"
import { EnrollResultSummary } from "./EnrollResultSummary"

export interface ManualEnrollFormProps {
  courseId: string | null
  onSuccess: () => void
}

export function ManualEnrollForm({
  courseId,
  onSuccess,
}: ManualEnrollFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<StudentFormValues>({
    mode: "onTouched",
    resolver: zodResolver(studentPayloadSchema),
    defaultValues: {
      rudeCode: "",
      identityCard: "",
      names: "",
      lastNames: "",
      birthDate: "",
      gender: "M",
    },
  })

  const enroll = useEnrollSingle()
  const birthBounds = birthDateBounds()
  const [skipped, setSkipped] = useState<EnrollResponse | null>(null)

  const onSubmit = handleSubmit(async (values) => {
    if (!courseId) return
    try {
      const response = await enroll.mutateAsync({
        id_course: courseId,
        student: values,
      })
      // Un retirado no se inscribe: el diálogo se queda para decirlo, en vez de cerrarse como si
      // hubiera salido bien.
      if (response.skippedWithdrawn.length > 0) setSkipped(response)
      else onSuccess()
    } catch {
      /* toast via interceptor */
    }
  })

  if (skipped) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm">
          El estudiante no se inscribió porque está retirado.
        </p>
        <EnrollResultSummary result={skipped} />
        <div className="flex justify-end pt-2">
          <Button type="button" onClick={onSuccess}>
            Cerrar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4">
          <Field data-invalid={Boolean(errors.rudeCode) || undefined}>
            <FieldLabel htmlFor="rudeCode">Código RUDE</FieldLabel>
            <Input
              id="rudeCode"
              aria-invalid={Boolean(errors.rudeCode) || undefined}
              {...register("rudeCode")}
            />
            {errors.rudeCode ? (
              <FieldError>{errors.rudeCode.message}</FieldError>
            ) : null}
          </Field>

          <Field data-invalid={Boolean(errors.identityCard) || undefined}>
            <FieldLabel htmlFor="identityCard">Carnet</FieldLabel>
            <Input
              id="identityCard"
              aria-invalid={Boolean(errors.identityCard) || undefined}
              {...register("identityCard")}
            />
            {errors.identityCard ? (
              <FieldError>{errors.identityCard.message}</FieldError>
            ) : null}
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field data-invalid={Boolean(errors.lastNames) || undefined}>
            <FieldLabel htmlFor="lastNames">Apellidos</FieldLabel>
            <Input
              id="lastNames"
              placeholder="Paterno Materno"
              aria-invalid={Boolean(errors.lastNames) || undefined}
              {...register("lastNames")}
            />
            {errors.lastNames ? (
              <FieldError>{errors.lastNames.message}</FieldError>
            ) : null}
          </Field>

          <Field data-invalid={Boolean(errors.names) || undefined}>
            <FieldLabel htmlFor="names">Nombres</FieldLabel>
            <Input
              id="names"
              aria-invalid={Boolean(errors.names) || undefined}
              {...register("names")}
            />
            {errors.names ? (
              <FieldError>{errors.names.message}</FieldError>
            ) : null}
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field data-invalid={Boolean(errors.birthDate) || undefined}>
            <FieldLabel htmlFor="birthDate">Fecha de nacimiento</FieldLabel>
            <Input
              id="birthDate"
              type="date"
              min={birthBounds.min}
              max={birthBounds.max}
              aria-invalid={Boolean(errors.birthDate) || undefined}
              {...register("birthDate")}
            />
            {errors.birthDate ? (
              <FieldError>{errors.birthDate.message}</FieldError>
            ) : null}
          </Field>

          <Field data-invalid={Boolean(errors.gender) || undefined}>
            <FieldLabel htmlFor="gender">Género</FieldLabel>
            {/* Controller y no setValue: es lo que usan los demás formularios, revalida al
                elegir, y el propio campo ya está tipado, así que sobra el cast. */}
            <Controller
              control={control}
              name="gender"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="gender">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="M">Masculino</SelectItem>
                    <SelectItem value="F">Femenino</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            {errors.gender ? (
              <FieldError>{errors.gender.message}</FieldError>
            ) : null}
          </Field>
        </div>
      </FieldGroup>

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="submit"
          className="bg-brand text-brand-foreground hover:bg-brand/90"
          disabled={enroll.isPending || !courseId}
        >
          {enroll.isPending ? "Inscribiendo…" : "Inscribir estudiante"}
        </Button>
      </div>
    </form>
  )
}
