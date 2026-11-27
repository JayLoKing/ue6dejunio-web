import { describe, expect, it } from "vitest"

import {
  credentialsSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "./credentials-schema"

describe("forgotPasswordSchema", () => {
  it("accepts a valid email", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@ue6.bo" }).success).toBe(
      true
    )
  })

  it("rejects a malformed email", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "not-an-email" }).success
    ).toBe(false)
  })
})

describe("resetPasswordSchema", () => {
  const strong = "Docente**7"

  it("accepts matching strong passwords", () => {
    const r = resetPasswordSchema.safeParse({
      newPassword: strong,
      confirmPassword: strong,
    })
    expect(r.success).toBe(true)
  })

  it("rejects when passwords do not match", () => {
    const r = resetPasswordSchema.safeParse({
      newPassword: strong,
      confirmPassword: "Otra**8clave",
    })
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(
        r.error.issues.some((i) => i.path.includes("confirmPassword"))
      ).toBe(true)
    }
  })

  it("rejects a weak password", () => {
    const r = resetPasswordSchema.safeParse({
      newPassword: "weak",
      confirmPassword: "weak",
    })
    expect(r.success).toBe(false)
  })
})

describe("credentialsSchema", () => {
  // No strength rule on login: the rules can change, and a password set under the old ones must
  // still let its owner in.
  it("accepts any non-empty password without spaces", () => {
    expect(
      credentialsSchema.safeParse({ email: "a@ue6.bo", password: "abc" })
        .success
    ).toBe(true)
  })

  it("rejects a password holding a space, with its own message", () => {
    const r = credentialsSchema.safeParse({
      email: "a@ue6.bo",
      password: "cla ve1",
    })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].message).toBe(
      "La contraseña no puede tener espacios."
    )
  })

  it("still asks for a password when it is empty", () => {
    const r = credentialsSchema.safeParse({ email: "a@ue6.bo", password: "" })
    expect(r.error?.issues[0].message).toBe("La contraseña es requerida")
  })
})
