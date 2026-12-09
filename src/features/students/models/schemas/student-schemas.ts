import { z } from "zod"

import { birthDateError } from "../../utils/birthDate"

/** Suma el error de `birthDateError` al campo, para que se muestre con los demás. */
const checkBirthDate = (v: string, ctx: z.RefinementCtx): void => {
  if (v === "") return
  const message = birthDateError(v)
  if (message) ctx.addIssue({ code: "custom", message })
}

export const studentPayloadSchema = z.object({
  rudeCode: z.string().min(1, "RUDE requerido").max(20),
  identityCard: z.string().min(1, "CI requerida").max(15),
  names: z.string().min(1, "Nombres requeridos").max(100),
  lastNames: z.string().min(1, "Apellidos requeridos").max(100),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato yyyy-MM-dd")
    .superRefine(checkBirthDate),
  gender: z.enum(["M", "F"]),
})

/**
 * Lo que pide el formulario de inscripción manual: los seis datos, aunque la API acepte menos. La
 * planilla de la escuela es la vía para inscribir sólo con el nombre; quien carga uno a mano lo
 * hace con la ficha completa en la mano.
 */
export type StudentFormValues = z.infer<typeof studentPayloadSchema>

/**
 * Lo que pide la edición de un estudiante: el espejo de `UpdateStudentRequest` de la API. Sólo los
 * nombres son obligatorios; un opcional vacío queda vacío. La fecha se compara como texto, que en
 * yyyy-MM-dd ordena igual que la fecha.
 *
 * La regla de edad vale sólo para una fecha distinta de la guardada, como en la API: una ficha con
 * una fecha antigua (un estudiante que pasó los 25, una fecha de nómina que nadie revisó) tiene que
 * poder guardar sus otros datos sin que se le exija corregir lo que nadie tocó.
 */
export const updateStudentSchemaFor = (storedBirthDate: string) =>
  z.object({
    rudeCode: z.string().trim().max(20, "Máximo 20 caracteres"),
    identityCard: z.string().trim().max(15, "Máximo 15 caracteres"),
    names: z
      .string()
      .trim()
      .min(1, "Nombres requeridos")
      .max(100, "Máximo 100 caracteres"),
    lastNames: z
      .string()
      .trim()
      .min(1, "Apellidos requeridos")
      .max(100, "Máximo 100 caracteres"),
    birthDate: z
      .string()
      .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), {
        message: "Formato yyyy-MM-dd",
      })
      .superRefine((v, ctx) => {
        if (v !== storedBirthDate) checkBirthDate(v, ctx)
      }),
    gender: z.enum(["", "M", "F"]),
  })

export type StudentEditValues = z.infer<
  ReturnType<typeof updateStudentSchemaFor>
>
