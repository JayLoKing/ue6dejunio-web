import { EyeIcon, EyeOffIcon } from "lucide-react"
import * as React from "react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, "type">

/**
 * Quita los espacios del campo en el mismo evento en que entran, tecleados o pegados, antes de que
 * nadie lea el valor: así el `onChange` de quien lo usa (y react-hook-form) ya recibe la
 * contraseña sin ellos. El cursor se corre lo que se quitó antes de él, para que escribir en medio
 * no lo mande al final.
 */
const dropWhitespace = (input: HTMLInputElement): void => {
  const raw = input.value
  if (!/\s/.test(raw)) return
  const caret = input.selectionStart ?? raw.length
  const removedBeforeCaret = (raw.slice(0, caret).match(/\s/g) ?? []).length
  input.value = raw.replace(/\s/g, "")
  const nextCaret = caret - removedBeforeCaret
  input.setSelectionRange(nextCaret, nextCaret)
}

/**
 * Campo de contraseña con el botón de mostrar/ocultar del propio sistema. Es un `Input` más: reenvía
 * el ref y todas las props, así que el spread de `register` de react-hook-form sigue funcionando.
 * El botón es `type="button"` para no enviar nunca el formulario que lo contiene. Una contraseña
 * no lleva espacios: el campo no los deja entrar.
 */
function PasswordInput({
  className,
  disabled,
  onChange,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = React.useState(false)
  const Icon = visible ? EyeOffIcon : EyeIcon

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    dropWhitespace(event.target)
    onChange?.(event)
  }

  return (
    <div className="relative">
      <Input
        {...props}
        onChange={handleChange}
        type={visible ? "text" : "password"}
        disabled={disabled}
        className={cn("pr-10", className)}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}

export { PasswordInput }
