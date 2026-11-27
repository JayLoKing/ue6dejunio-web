import { QueryClient } from "@tanstack/react-query"
import { isAxiosError } from "axios"

/** Cuántas veces se repite una query que falló por algo que repetir puede arreglar. */
const MAX_RETRIES = 1

/**
 * Un 4xx no se repite: es la respuesta del servidor, y pedir de nuevo trae la misma. El 429 es
 * el caso que más importa — repetirlo gasta el cupo que se acaba de agotar y alarga el bloqueo.
 *
 * Lo demás (5xx, red caída, un error que no viene de axios) se repite una vez, como antes.
 * `failureCount` arranca en 0 en la primera decisión.
 */
export const shouldRetryQuery = (
  failureCount: number,
  error: unknown
): boolean => {
  const status = isAxiosError(error) ? error.response?.status : undefined
  if (status !== undefined && status >= 400 && status < 500) return false
  return failureCount < MAX_RETRIES
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
    mutations: {
      retry: 0,
    },
  },
})
