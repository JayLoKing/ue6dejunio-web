import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export interface ErrorFallbackProps {
  error?: unknown
  reset?: () => void
}

const isErrorWithMessage = (e: unknown): e is { message: string } =>
  typeof e === "object" &&
  e !== null &&
  "message" in e &&
  typeof (e as { message: unknown }).message === "string"

/**
 * Lo que se le dice a la persona. No es `error.message`: acá llega cualquier error de JavaScript,
 * casi siempre en inglés ("Cannot read properties of undefined"), y eso no le dice ni qué pasó ni
 * qué hacer.
 */
const FRIENDLY_MESSAGE =
  "Algo salió mal al mostrar esta pantalla. Recarga la página; si vuelve a pasar, comunícate con el Director."

export function ErrorFallback({ error, reset }: ErrorFallbackProps) {
  // El texto técnico se queda, plegado y en chico: no es para quien usa el sistema, pero es lo
  // único que sirve cuando alguien llama al Director con una captura de la pantalla.
  const technicalDetail = isErrorWithMessage(error) ? error.message.trim() : ""

  const handleRetry = () => {
    if (reset) {
      reset()
      return
    }
    window.location.reload()
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md border-brand/30">
        <CardHeader className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangleIcon data-icon className="size-6" />
          </div>
          <CardTitle>Algo salió mal</CardTitle>
          <CardDescription>{FRIENDLY_MESSAGE}</CardDescription>
        </CardHeader>
        {technicalDetail && (
          <CardContent>
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer text-center">
                Detalle técnico
              </summary>
              <p className="mt-2 font-mono break-words">{technicalDetail}</p>
            </details>
          </CardContent>
        )}
        <CardFooter className="flex justify-center">
          <Button onClick={handleRetry}>
            <RefreshCwIcon data-icon="inline-start" />
            Reintentar acción
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
