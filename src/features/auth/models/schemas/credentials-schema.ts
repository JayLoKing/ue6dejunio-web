import { z } from "zod"

import {
  emailString,
  nameString,
  PASSWORD_WHITESPACE_MESSAGE,
  passwordString,
  phoneString,
} from "@/lib/validation/rules"

export const credentialsSchema = z.object({
  email: emailString(),
  password: z
    .string({ message: "La contraseña es requerida" })
    .min(1, "La contraseña es requerida")
    // Sin regla de fuerza: una contraseña puesta con las reglas de antes tiene que seguir
    // entrando. Espacios no hay en ninguna, así que esa sí se pide.
    .regex(/^\S*$/, PASSWORD_WHITESPACE_MESSAGE),
})

export type CredentialsFormValues = z.infer<typeof credentialsSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Contraseña actual requerida"),
    newPassword: passwordString(),
    confirmPassword: z.string().min(1, "Confirma la contraseña"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  })

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>

export const forgotPasswordSchema = z.object({
  email: emailString(),
})

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>

export const resetPasswordSchema = z
  .object({
    newPassword: passwordString(),
    confirmPassword: z.string().min(1, "Confirma la contraseña"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  })

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>

export const profileSchema = z.object({
  names: nameString("Nombres"),
  lastNames: nameString("Apellidos"),
  phone: phoneString(),
})

export type ProfileFormValues = z.infer<typeof profileSchema>

export const changeEmailSchema = z.object({
  // La misma regla que al registrar a alguien: si no se puede crear con esa dirección, tampoco
  // se puede pasar a ella.
  newEmail: emailString(),
  currentPassword: z.string().min(1, "Contraseña actual requerida"),
})

export type ChangeEmailFormValues = z.infer<typeof changeEmailSchema>
