import { useAuthStore } from "@/features/auth/store/authStore"
import { env } from "@/config/env"
import axios, {
  AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios"
import { toast } from "sonner"

import { fieldErrorsFromBody } from "./serverFieldErrors"

const baseURL: string = env.VITE_API_URL

interface ApiErrorPayload {
  message?: string
  error?: string
  detail?: string
  title?: string
  details?: unknown
}

/**
 * El cuerpo de error tal como puede llegar, no sólo como lo manda la API.
 *
 * El `ErrorResponse` de la API (el record del backend, no un tipo de acá) es siempre un objeto,
 * pero entre el navegador y el handler hay un proxy y un servidor que contestan texto plano o HTML
 * cuando algo se cae antes de llegar.
 */
type ApiErrorBody = ApiErrorPayload | string

const GENERIC_FAILURE = "Ocurrió un error inesperado. Intenta de nuevo."

const NETWORK_FAILURE =
  "No se pudo conectar con el servidor. Revisa tu conexión a internet e intenta de nuevo."

const TIMEOUT_FAILURE =
  "El servidor tardó demasiado en responder. Intenta de nuevo en unos segundos."

const UNAVAILABLE =
  "El sistema no está disponible en este momento. Intenta de nuevo en unos minutos."

const INVALID_DATA =
  "Hay datos inválidos. Revisa el formulario e intenta de nuevo."

/**
 * Qué significa cada estado cuando la respuesta no trae un mensaje que se pueda mostrar: qué pasó
 * y qué hacer. Es lo que reemplaza al texto de axios ("Request failed with status code 502"), que
 * está en inglés y no le dice a nadie qué hacer.
 */
const STATUS_FALLBACKS: Readonly<Record<number, string>> = {
  400: INVALID_DATA,
  403: "No tienes permiso para realizar esta acción.",
  404: "No se encontró lo que buscabas. Actualiza la página e intenta de nuevo.",
  409: "No se pudo completar la operación porque entra en conflicto con datos existentes.",
  422: INVALID_DATA,
  500: "Ocurrió un error inesperado en el servidor. Intenta de nuevo en unos minutos; si continúa, comunícate con el Director.",
  502: UNAVAILABLE,
  503: UNAVAILABLE,
  504: UNAVAILABLE,
}

/**
 * Los códigos con los que axios marca un pedido que venció: `ECONNABORTED` por el `timeout` de la
 * config, `ETIMEDOUT` cuando se pide con `transitional.clarifyTimeoutError`.
 */
const TIMEOUT_CODES: ReadonlySet<string | undefined> = new Set([
  AxiosError.ECONNABORTED,
  AxiosError.ETIMEDOUT,
])

/**
 * Lo que se dice cuando el cuerpo no trae nada mostrable. Nunca `error.message`: ese texto lo
 * escribe axios, en inglés.
 */
const fallbackFor = (error: AxiosError, status: number): string => {
  if (TIMEOUT_CODES.has(error.code)) return TIMEOUT_FAILURE
  if (status === 0) return NETWORK_FAILURE
  return STATUS_FALLBACKS[status] ?? GENERIC_FAILURE
}

/**
 * El primer campo que trae algo escrito, ya sin los espacios de alrededor. Existir no alcanza: un
 * `{"message":""}` deja el cartel con el título en blanco, así que la búsqueda sigue hasta el que
 * dice algo — y devuelve lo mismo que midió, no el original con su relleno.
 */
const firstFilled = (
  ...candidates: (string | undefined)[]
): string | undefined =>
  candidates
    .map((candidate) => candidate?.trim())
    .find((candidate) => candidate)

/**
 * El mensaje que la API escribió para una persona, si lo hay.
 *
 * Un cuerpo en texto plano no cuenta: el `ErrorResponse` de la API es siempre un objeto, así que
 * texto o HTML es el proxy o el servidor que se cayó antes del handler, y habla en inglés. Del
 * objeto valen `message` y `detail`; `error` y `title` son la frase del estado ("Not Found"), y
 * un `message` que sólo la repite —hay ramas del handler que lo hacen— tampoco dice nada.
 */
const apiMessage = (data: ApiErrorBody | undefined): string | undefined => {
  if (!data || typeof data === "string") return undefined
  const reasonPhrase = firstFilled(data.error, data.title)
  const message = firstFilled(data.message, data.detail)
  return message === reasonPhrase ? undefined : message
}

const extractMessage = (error: AxiosError<ApiErrorBody>): string =>
  apiMessage(error.response?.data) ??
  fallbackFor(error, error.response?.status ?? 0)

/** Cuántos campos rechazados entran en la descripción antes de resumir el resto. */
const MAX_LISTED_FIELDS = 3

/**
 * La descripción del cartel: el código y, si la API dijo qué campos rechazó, lo que dice de cada
 * uno. El mensaje general ("Hay datos inválidos…") no nombra el campo; sin esto, quien llena el
 * formulario no sabe cuál corregir cuando el campo no está a la vista para marcarlo.
 */
const describeFailure = (
  status: number,
  data: ApiErrorBody | undefined
): string => {
  const messages = fieldErrorsFromBody(data).map(({ message }) => message)
  const listed = messages.slice(0, MAX_LISTED_FIELDS)
  const rest = messages.length - listed.length
  return [
    `Código ${status}`,
    ...listed,
    ...(rest > 0 ? [`y ${rest} más`] : []),
  ].join(" · ")
}

/**
 * El `id` del cartel del 429. sonner reemplaza el que ya tiene ese id en lugar de apilar otro:
 * cuando la pantalla cae en el límite fallan juntos todos los pedidos que tenía en vuelo, y sin
 * esto cada uno levantaba su propio cartel con el mismo texto.
 */
const RATE_LIMIT_TOAST_ID = "rate-limit"

/**
 * Los segundos de `Retry-After`, o null si no vino o no es un número de segundos (la cabecera
 * también admite una fecha; la API manda segundos). El navegador sólo la deja leer si el
 * servidor la expone por CORS, así que su ausencia es un caso normal, no un error.
 */
const retryAfterSeconds = (error: AxiosError): number | null => {
  const raw: unknown = error.response?.headers?.["retry-after"]
  const text = typeof raw === "string" ? raw.trim() : ""
  if (!/^\d+$/.test(text)) return null
  const seconds = Number(text)
  return seconds > 0 ? seconds : null
}

/** El cartel del 429: qué pasó y qué hacer, con la espera cuando el servidor la dice. */
const showRateLimitToast = (error: AxiosError): void => {
  const seconds = retryAfterSeconds(error)
  const wait =
    seconds === null
      ? "unos segundos"
      : `${seconds} ${seconds === 1 ? "segundo" : "segundos"}`
  toast.error("Hiciste demasiadas solicitudes seguidas", {
    id: RATE_LIMIT_TOAST_ID,
    description: `Código 429 · Espera ${wait} y vuelve a intentarlo.`,
  })
}

const createAxiosInstance = (): AxiosInstance => axios.create({ baseURL })

/** Exportado para poder afirmar el manejo de errores sobre una instancia propia, sin tocar la real. */
export const setupInterceptors = (instance: AxiosInstance): void => {
  instance.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      // Un `FormData` se manda solo: el navegador le pone su `multipart/form-data` con el
      // `boundary` que acaba de generar. Pisarlo con `application/json` deja un cuerpo que el
      // servidor no puede partir, y el error sale del otro lado sin nombrar la causa.
      if (!(config.data instanceof FormData)) {
        config.headers["Content-Type"] = "application/json"
      }
      const jwt = useAuthStore.getState().accessToken
      if (jwt) {
        config.headers["Authorization"] = `Bearer ${jwt}`
      }
      return config
    },
    (error: AxiosError) => Promise.reject(error)
  )

  instance.interceptors.response.use(
    (response) => response,
    (error: AxiosError<ApiErrorBody>) => {
      const status = error.response?.status ?? 0

      // Dos cosas distintas contestan 401, y lo que las separa es si había token.
      //
      // Con token es una sesión que venció: se marca vencida y se sale callado, porque
      // `SessionExpiryNotice` ya muestra el cartel con la puerta y dos avisos para un solo hecho
      // sobran. Sin token es un intento de entrar que falló, y baja al toast como cualquier otro
      // error — el servidor contesta "Credenciales inválidas" y hay que mostrarlo.
      if (status === 401 && useAuthStore.getState().accessToken) {
        useAuthStore.getState().expireSession()
        return Promise.reject(error)
      }

      // Todo lo que llegue hasta acá se cuenta, incluido lo que no trae estado: un servidor que
      // no contesta deja `status` en 0 y merece aviso igual. La excepción es lo que la interfaz
      // canceló ella misma al desmontar o al cambiar de filtro — eso no es una falla, y avisarlo
      // sería acusar al usuario de algo que hizo la aplicación.
      //
      // El código va sólo cuando existe: a quien perdió la conexión, "Código desconocido" no le
      // agrega nada sobre el mensaje que ya lee.
      if (error.code === AxiosError.ERR_CANCELED) {
        return Promise.reject(error)
      }

      // El límite de pedidos no es un error de lo que se pidió: el mensaje del servidor no le
      // dice a nadie qué hacer, y varios a la vez tienen que quedar en un solo cartel.
      if (status === 429) {
        showRateLimitToast(error)
        return Promise.reject(error)
      }

      toast.error(
        extractMessage(error),
        status > 0
          ? { description: describeFailure(status, error.response?.data) }
          : undefined
      )

      return Promise.reject(error)
    }
  )
}

const initAxios = (): AxiosInstance => {
  const httpClient = createAxiosInstance()
  setupInterceptors(httpClient)
  return httpClient
}

export const httpClient: AxiosInstance = initAxios()
