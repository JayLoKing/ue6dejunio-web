import { z } from "zod"

/** Collapse inner whitespace + trim ends. */
export const cleanSpaces = (raw: string): string =>
  raw.replace(/\s+/g, " ").trim()

/** Trimmed non-empty string. Transforms (cleans) before validating length. */
export const trimmedString = (opts: {
  min?: number
  max?: number
  field?: string
}) => {
  const { min = 1, max = 200, field = "Campo" } = opts
  return z
    .string()
    .transform(cleanSpaces)
    .pipe(
      z
        .string()
        .min(min, `${field}: mínimo ${min} caracteres`)
        .max(max, `${field}: máximo ${max} caracteres`)
    )
}

// Letters incl. Spanish accents, ñ, spaces, apostrophe, hyphen.
const NAME_RE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/

/** Names / lastNames — letters only (accents allowed), cleaned. */
export const nameString = (field: string, max = 100) =>
  z
    .string()
    .transform(cleanSpaces)
    .pipe(
      z
        .string()
        .min(1, `${field} es requerido`)
        .max(max, `${field}: máximo ${max} caracteres`)
        .regex(NAME_RE, `${field}: solo letras`)
    )

/** Bolivian-style CI: 5-12 digits, optional 0-3 trailing complement letters (15 max). */
export const ciString = () =>
  z
    .string()
    .transform((s) => s.trim())
    .pipe(
      z
        .string()
        .min(5, "CI: mínimo 5 caracteres")
        .max(15, "CI: máximo 15 caracteres")
        .regex(/^[0-9]{5,12}[A-Za-z]{0,3}$/, "CI inválido")
    )

/** Email, cleaned + lowercased. */
export const emailString = () =>
  z
    .string()
    .transform((s) => s.trim().toLowerCase())
    .pipe(z.string().email("Correo inválido").max(100, "Correo muy largo"))

/**
 * A Bolivian number, as the API checks it: a mobile is 8 digits starting with 6 or 7, a landline
 * is 7 digits starting with the department code (2, 3 or 4). Digits only, no country prefix.
 */
export const BOLIVIAN_PHONE_PATTERN = /^(?:[67]\d{7}|[234]\d{6})$/

export const BOLIVIAN_PHONE_MESSAGE =
  "Ingresa un número de Bolivia válido: celular de 8 dígitos (6 o 7 al inicio) o fijo de 7 dígitos."

/**
 * What every phone input carries: the numeric keypad on a phone, and a stop at the longest Bolivian
 * number (a mobile, 8 digits), so a ninth digit cannot be typed at all.
 */
export const phoneInputProps = {
  type: "tel",
  inputMode: "numeric",
  maxLength: 8,
  autoComplete: "tel-national",
} as const

/** Phone: optional; when present, a Bolivian mobile or landline. */
export const phoneString = () =>
  z
    .string()
    .transform((s) => s.trim())
    .pipe(
      z.string().refine((v) => v === "" || BOLIVIAN_PHONE_PATTERN.test(v), {
        message: BOLIVIAN_PHONE_MESSAGE,
      })
    )
    .optional()
    .or(z.literal(""))

// ---- Password strength ----

export interface PasswordRule {
  id: string
  label: string
  test: (v: string) => boolean
}

export const PASSWORD_RULES: PasswordRule[] = [
  { id: "len", label: "Mínimo 8 caracteres", test: (v) => v.length >= 8 },
  { id: "upper", label: "Una mayúscula", test: (v) => /[A-Z]/.test(v) },
  { id: "lower", label: "Una minúscula", test: (v) => /[a-z]/.test(v) },
  { id: "digit", label: "Un número", test: (v) => /[0-9]/.test(v) },
  {
    id: "special",
    // A space is not a special character: it is not allowed at all (see "nospace").
    label: "Un carácter especial",
    test: (v) => /[^A-Za-z0-9\s]/.test(v),
  },
  { id: "nospace", label: "Sin espacios", test: (v) => !/\s/.test(v) },
]

export const isStrongPassword = (v: string): boolean =>
  PASSWORD_RULES.every((r) => r.test(v))

export const PASSWORD_WHITESPACE_MESSAGE =
  "La contraseña no puede tener espacios."

/**
 * Every whitespace character removed, not only the ends. A password never holds a space: the
 * input drops them as they are typed, and each form strips them again before sending.
 */
export const stripWhitespace = (v: string): string => v.replace(/\s/g, "")

/**
 * Capped at 100 to match the API's change and reset password requests. Whitespace gets its own
 * message, checked before strength, so the user reads the exact reason.
 */
export const passwordString = () =>
  z
    .string()
    .max(100, "Contraseña: máximo 100 caracteres")
    .regex(/^\S*$/, PASSWORD_WHITESPACE_MESSAGE)
    .refine(isStrongPassword, {
      message: "La contraseña no cumple los requisitos",
    })
