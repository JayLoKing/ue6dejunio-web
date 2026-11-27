import { useAuthStore } from "@/features/auth/store/authStore"
import { env } from "@/config/env"
import axios, {
  AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios"
import { toast } from "sonner"

const baseURL: string = env.VITE_API_URL

interface ApiErrorPayload {
  message?: string
  error?: string
  detail?: string
  title?: string
}

/**
 * El cuerpo de error tal como puede llegar, no sólo como lo manda la API.
 *
 * El `ErrorResponse` de la API (el record del backend, no un tipo de acá) es siempre un objeto,
 * pero entre el navegador y el handler hay un proxy y un servidor que contestan texto plano o HTML
 * cuando algo se cae antes de llegar.
 */
type ApiErrorBody = ApiErrorPayload | string

const GENERIC_FAILURE = "Ocurrió un error inesperado."

/** Hasta dónde un cuerpo en texto plano sigue siendo algo que alguien puede leer en un cartel. */
const MAX_PLAIN_TEXT = 200

/**
 * Lo que se puede mostrar de un cuerpo que no vino en el formato de la API.
 *
 * Un proxy caído contesta una página de error entera. Tal cual, eso es una pared de markup
 * dentro de un toast: ilegible, y encima tapa la pantalla. Una línea corta se muestra; lo que
 * empieza como HTML no es un mensaje para nadie, y lo largo se corta.
 */
const asReadableText = (body: string): string => {
  const text = body.trim()
  if (!text || text.startsWith("<")) return GENERIC_FAILURE
  return text.length > MAX_PLAIN_TEXT
    ? `${text.slice(0, MAX_PLAIN_TEXT).trimEnd()}…`
    : text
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

const extractMessage = (error: AxiosError<ApiErrorBody>): string => {
  const data = error.response?.data
  if (data) {
    if (typeof data === "string") return asReadableText(data)
    return (
      firstFilled(data.message, data.detail, data.title, data.error) ??
      GENERIC_FAILURE
    )
  }
  if (error.code === AxiosError.ERR_NETWORK)
    return "No se pudo conectar con el servidor."
  return error.message || GENERIC_FAILURE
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
        status > 0 ? { description: `Código ${status}` } : undefined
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
