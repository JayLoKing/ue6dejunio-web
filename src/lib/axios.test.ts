import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { setupInterceptors } from "./axios"
import { useAuthStore } from "@/features/auth/store/authStore"

const toastError = vi.hoisted(() => vi.fn())
vi.mock("sonner", () => ({ toast: { error: toastError } }))

/**
 * Un cliente que falla con el estado y el cuerpo que se le pidan, con los interceptores reales
 * encima.
 *
 * El adapter lanza el `AxiosError` en lugar de devolver la respuesta: `validateStatus` lo aplican
 * los adapters que trae axios, no el pipeline, así que uno propio que devuelve un 401 lo daría
 * por bueno y el interceptor de error nunca correría. Armado así, lo que llega al interceptor es
 * la misma forma que le llega en producción, con su `response` y su `code`.
 */
const clientRejectingWith = (
  status: number,
  data: unknown,
  headers: Record<string, string> = {}
): AxiosInstance => {
  const client = axios.create()
  setupInterceptors(client)
  client.defaults.adapter = async (config) => {
    const response = {
      status,
      statusText: "",
      data,
      headers,
      config,
    } as AxiosResponse
    throw new AxiosError(
      `Request failed with status code ${status}`,
      AxiosError.ERR_BAD_REQUEST,
      config,
      null,
      response
    )
  }
  return client
}

/** Un cliente que falla sin respuesta: el servidor no contestó, o alguien canceló el pedido. */
const clientFailingWithout = (code: string): AxiosInstance => {
  const client = axios.create()
  setupInterceptors(client)
  client.defaults.adapter = async (config) => {
    throw new AxiosError("Network Error", code, config)
  }
  return client
}

const CREDENTIALS_REJECTED = { message: "Credenciales inválidas" }

beforeEach(() => {
  toastError.mockClear()
  useAuthStore.setState({ accessToken: null, sessionExpired: false })
})

describe("las cabeceras que salen", () => {
  /** Un cliente que no falla, para poder leer la config con la que salió el pedido. */
  const clientCapturingConfig = () => {
    const client = axios.create()
    setupInterceptors(client)
    let sent: InternalAxiosRequestConfig | undefined
    client.defaults.adapter = async (config) => {
      sent = config
      return { status: 200, statusText: "", data: {}, headers: {}, config }
    }
    return { client, sent: () => sent }
  }

  it("declara JSON para un cuerpo normal", async () => {
    const { client, sent } = clientCapturingConfig()

    await client.post("/courses", { name: "Primero A" })

    expect(sent()?.headers["Content-Type"]).toBe("application/json")
  })

  /**
   * Un `FormData` se manda solo: el navegador le pone su `multipart/form-data` con el `boundary`
   * que acaba de generar. Pisarlo con JSON deja un cuerpo que el servidor no puede partir, y la
   * falla aparece del otro lado sin nombrar la causa.
   */
  it("no pisa el tipo de un FormData", async () => {
    const { client, sent } = clientCapturingConfig()

    await client.post("/students/import", new FormData())

    expect(sent()?.headers["Content-Type"]).not.toBe("application/json")
  })
})

describe("el 401 de un login que falla", () => {
  /**
   * Es el caso que se veía roto desde afuera: escribías mal la contraseña y no pasaba nada. El
   * interceptor cortaba en 401 antes del toast, así que el servidor decía "Credenciales
   * inválidas" y nadie lo mostraba.
   */
  it("dice lo que el servidor contestó", async () => {
    const client = clientRejectingWith(401, CREDENTIALS_REJECTED)

    await expect(client.post("/auth/login")).rejects.toThrow()

    expect(toastError).toHaveBeenCalledOnce()
    expect(toastError.mock.calls[0][0]).toBe("Credenciales inválidas")
  })

  /**
   * Y no marca vencida una sesión que nunca existió. `expireSession` borra el store entero y
   * levanta el cartel de sesión vencida; dispararlo en la pantalla de entrar es contarle a la
   * persona que perdió algo que todavía no tenía.
   */
  it("no marca vencida una sesión que nunca existió", async () => {
    const client = clientRejectingWith(401, CREDENTIALS_REJECTED)

    await expect(client.post("/auth/login")).rejects.toThrow()

    expect(useAuthStore.getState().sessionExpired).toBe(false)
  })
})

describe("el 401 de una sesión que venció", () => {
  /**
   * El otro 401, el que sí tenía razón de ser silencioso: acá no hace falta un toast porque
   * `SessionExpiryNotice` ya muestra el cartel con la puerta. Dos avisos para un solo hecho.
   */
  it("levanta el cartel y no dice nada más", async () => {
    useAuthStore.setState({ accessToken: "un-token-vencido" })
    const client = clientRejectingWith(401, { message: "Token expirado" })

    await expect(client.get("/courses")).rejects.toThrow()

    expect(useAuthStore.getState().sessionExpired).toBe(true)
    expect(toastError).not.toHaveBeenCalled()
  })
})

describe("el 401 de una cuenta dada de baja", () => {
  /**
   * El Director saliente de un cambio de dirección: su token sigue vigente, pero la API relee
   * `active` en cada pedido y contesta 401. Tiene que caer en la misma salida que una sesión
   * vencida —store vaciado y cartel de ingreso—, y no quedar con la pantalla puesta y cada pedido
   * fallando. El caso sirve de ejemplo para cualquier baja: no hay una rama aparte.
   */
  it("cierra la sesión y levanta el cartel, sin toast", async () => {
    useAuthStore.setState({ accessToken: "token-aun-vigente", userId: "dir-1" })
    const client = clientRejectingWith(401, { message: "Cuenta desactivada" })

    await expect(client.get("/users/director-handover")).rejects.toThrow()

    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().userId).toBeNull()
    expect(useAuthStore.getState().sessionExpired).toBe(true)
    expect(toastError).not.toHaveBeenCalled()
  })
})

describe("el resto de los errores", () => {
  it("los cuenta con su código", async () => {
    const client = clientRejectingWith(409, { message: "El curso ya existe" })

    await expect(client.post("/courses")).rejects.toThrow()

    expect(toastError).toHaveBeenCalledWith("El curso ya existe", {
      description: "Código 409",
    })
  })

  /**
   * Un cuerpo en texto plano nunca es de la API —su `ErrorResponse` es siempre un objeto—: es el
   * proxy o el servidor que se cayó antes del handler, y habla en inglés ("Bad Gateway"). Lo que
   * se muestra es lo que significa el estado, en castellano y con qué hacer.
   */
  it("traduce el texto plano de un proxy a lo que significa el estado", async () => {
    const client = clientRejectingWith(502, "Bad Gateway")

    await expect(client.get("/courses")).rejects.toThrow()

    expect(toastError).toHaveBeenCalledWith(
      "El sistema no está disponible en este momento. Intenta de nuevo en unos minutos.",
      { description: "Código 502" }
    )
  })

  /**
   * Un proxy caído no contesta una línea: contesta su página de error entera. Volcada tal cual
   * en un toast es una pared de markup que tapa la pantalla y no dice nada.
   */
  it("no vuelca una página de error dentro del cartel", async () => {
    const client = clientRejectingWith(
      503,
      "<html><body><h1>503 Service Unavailable</h1></body></html>"
    )

    await expect(client.get("/courses")).rejects.toThrow()

    expect(toastError.mock.calls[0][0]).toBe(
      "El sistema no está disponible en este momento. Intenta de nuevo en unos minutos."
    )
  })

  /**
   * Sin cuerpo —lo normal en un 502/503/504 del proxy, y en un 403/404 que corta antes del
   * handler— lo único que quedaba era el texto de axios: "Request failed with status code 502".
   * Cada estado dice ahora qué pasó y qué hacer, y el código sigue en la descripción.
   */
  it.each<[number, string]>([
    [
      500,
      "Ocurrió un error inesperado en el servidor. Intenta de nuevo en unos minutos; si continúa, comunícate con el Director.",
    ],
    [
      502,
      "El sistema no está disponible en este momento. Intenta de nuevo en unos minutos.",
    ],
    [
      503,
      "El sistema no está disponible en este momento. Intenta de nuevo en unos minutos.",
    ],
    [
      504,
      "El sistema no está disponible en este momento. Intenta de nuevo en unos minutos.",
    ],
    [
      404,
      "No se encontró lo que buscabas. Actualiza la página e intenta de nuevo.",
    ],
    [403, "No tienes permiso para realizar esta acción."],
    [400, "Hay datos inválidos. Revisa el formulario e intenta de nuevo."],
    [422, "Hay datos inválidos. Revisa el formulario e intenta de nuevo."],
    [418, "Ocurrió un error inesperado. Intenta de nuevo."],
  ])("sin cuerpo, el %i dice qué pasó y qué hacer", async (status, message) => {
    const client = clientRejectingWith(status, "")

    await expect(client.get("/courses")).rejects.toThrow()

    expect(toastError).toHaveBeenCalledWith(message, {
      description: `Código ${status}`,
    })
  })

  /**
   * El campo `error` del `ErrorResponse` es la frase del estado en inglés ("Not Found"), y hay
   * ramas del handler que la repiten como `message`. Ninguna de las dos es un mensaje para
   * nadie: cae a lo que significa el estado.
   */
  it("no muestra la frase en inglés del estado", async () => {
    const client = clientRejectingWith(404, {
      error: "Not Found",
      message: "Not Found",
    })

    await expect(client.get("/courses/9")).rejects.toThrow()

    expect(toastError.mock.calls[0][0]).toBe(
      "No se encontró lo que buscabas. Actualiza la página e intenta de nuevo."
    )
  })

  /**
   * Un campo presente pero vacío no es un mensaje. Ganaba la cadena igual y el cartel salía con
   * el título en blanco: la misma nada que este archivo dejó de mostrar.
   */
  it("salta un campo que vino vacío y usa el que sí dice algo", async () => {
    const client = clientRejectingWith(422, {
      message: "   ",
      detail: "El RUDE ya está registrado",
    })

    await expect(client.post("/students")).rejects.toThrow()

    expect(toastError.mock.calls[0][0]).toBe("El RUDE ya está registrado")
  })

  /**
   * El campo que gana se muestra tal como se midió. La condición lo evaluaba con `trim()` y
   * después devolvía el original, así que un valor con espacios alrededor pasaba la prueba de
   * "dice algo" y llegaba al cartel con el relleno puesto.
   */
  it("muestra el campo sin los espacios que traía alrededor", async () => {
    const client = clientRejectingWith(409, {
      message: "  El curso ya existe  ",
    })

    await expect(client.post("/courses")).rejects.toThrow()

    expect(toastError.mock.calls[0][0]).toBe("El curso ya existe")
  })

  /**
   * Un servidor que no contesta no deja estado, así que `status` queda en 0 y la condición que
   * miraba `>= 400` lo dejaba pasar sin decir nada — el mismo silencio que la contraseña
   * equivocada, y con el mensaje ya escrito en `extractMessage` sin que nadie lo alcanzara.
   */
  it("avisa cuando el servidor no contesta", async () => {
    const client = clientFailingWithout(AxiosError.ERR_NETWORK)

    await expect(client.get("/courses")).rejects.toThrow()

    expect(toastError).toHaveBeenCalledOnce()
    expect(toastError.mock.calls[0][0]).toBe(
      "No se pudo conectar con el servidor. Revisa tu conexión a internet e intenta de nuevo."
    )
  })

  /**
   * Un pedido que vence tampoco deja estado, y axios lo cuenta en inglés: "timeout of 10000ms
   * exceeded". Ese texto era lo que llegaba al cartel.
   */
  it.each([AxiosError.ECONNABORTED, AxiosError.ETIMEDOUT])(
    "avisa en castellano cuando el servidor tarda demasiado (%s)",
    async (code) => {
      const client = clientFailingWithout(code)

      await expect(client.get("/courses")).rejects.toThrow()

      expect(toastError).toHaveBeenCalledWith(
        "El servidor tardó demasiado en responder. Intenta de nuevo en unos segundos.",
        undefined
      )
    }
  )

  /**
   * Un pedido cancelado no es una falla: lo cancela la propia interfaz al desmontar o al cambiar
   * de filtro, y avisarlo sería acusar al usuario de un error que cometió la aplicación.
   */
  it("se calla cuando el pedido se canceló", async () => {
    const client = clientFailingWithout(AxiosError.ERR_CANCELED)

    await expect(client.get("/courses")).rejects.toThrow()

    expect(toastError).not.toHaveBeenCalled()
  })

  /**
   * Un 403 con sesión viva no es una sesión vencida: el token sirve, lo que falta es el permiso.
   * Sin esta distinción, pedir algo ajeno cerraría la sesión de quien lo pidió.
   */
  it("un permiso negado no cierra la sesión", async () => {
    useAuthStore.setState({ accessToken: "un-token-bueno" })
    const client = clientRejectingWith(403, { message: "Acceso denegado" })

    await expect(client.get("/users")).rejects.toThrow()

    expect(useAuthStore.getState().sessionExpired).toBe(false)
    expect(toastError).toHaveBeenCalledOnce()
  })
})

/**
 * La API corta en 100 pedidos por minuto. Una pantalla que cae en el límite no falla una vez:
 * fallan juntos todos los pedidos que tenía en vuelo, y cada uno levantaba su propio cartel con
 * el mismo texto. Ahora es uno solo, que dice qué pasó y cuánto esperar.
 */
describe("el 429 del límite de pedidos", () => {
  const RATE_LIMITED = { message: "Demasiadas solicitudes" }

  it("dice cuánto esperar cuando el servidor lo manda", async () => {
    const client = clientRejectingWith(429, RATE_LIMITED, {
      "retry-after": "30",
    })

    await expect(client.get("/criteria")).rejects.toThrow()

    expect(toastError).toHaveBeenCalledWith(
      "Hiciste demasiadas solicitudes seguidas",
      {
        id: "rate-limit",
        description: "Código 429 · Espera 30 segundos y vuelve a intentarlo.",
      }
    )
  })

  it("habla en singular cuando es un segundo", async () => {
    const client = clientRejectingWith(429, RATE_LIMITED, {
      "retry-after": "1",
    })

    await expect(client.get("/criteria")).rejects.toThrow()

    expect(toastError.mock.calls[0][1]).toEqual({
      id: "rate-limit",
      description: "Código 429 · Espera 1 segundo y vuelve a intentarlo.",
    })
  })

  /**
   * El navegador sólo deja leer las cabeceras que el servidor expone por CORS; sin ella, o con un
   * valor que no es un número de segundos, no se inventa una espera.
   */
  it.each<Record<string, string>>([
    {},
    { "retry-after": "Wed, 21 Oct 2026 07:28:00 GMT" },
  ])("sin una espera legible pide unos segundos (%o)", async (headers) => {
    const client = clientRejectingWith(429, RATE_LIMITED, headers)

    await expect(client.get("/criteria")).rejects.toThrow()

    expect(toastError.mock.calls[0][1]).toEqual({
      id: "rate-limit",
      description: "Código 429 · Espera unos segundos y vuelve a intentarlo.",
    })
  })

  /**
   * sonner reemplaza el cartel que ya tiene ese `id` en lugar de apilar otro. Que todas las
   * fallas usen el mismo es lo que deja uno solo en pantalla.
   */
  it("varios pedidos rechazados a la vez comparten un solo cartel", async () => {
    const client = clientRejectingWith(429, RATE_LIMITED, {
      "retry-after": "12",
    })

    await Promise.allSettled([
      client.get("/criteria"),
      client.get("/assessment-events"),
      client.get("/assessment-scores/sheet"),
    ])

    expect(toastError).toHaveBeenCalledTimes(3)
    const ids = toastError.mock.calls.map(([, options]) => options?.id)
    expect(new Set(ids)).toEqual(new Set(["rate-limit"]))
  })
})

describe("el 409 y los campos que la API rechaza", () => {
  /**
   * Un 409 sin mensaje caía en el genérico ("Ocurrió un error inesperado"), que no dice que lo
   * que choca son datos que ya existen.
   */
  it("explica un conflicto que llegó sin mensaje", async () => {
    const client = clientRejectingWith(409, {})

    await expect(client.post("/subjects")).rejects.toThrow()

    expect(toastError).toHaveBeenCalledWith(
      "No se pudo completar la operación porque entra en conflicto con datos existentes.",
      { description: "Código 409" }
    )
  })

  /**
   * La API manda el mensaje general en `message` y lo que cada campo tiene mal en `details`. El
   * cartel dice ambas cosas: el general como título y los campos en la descripción.
   */
  it("lista en la descripción lo que dice cada campo", async () => {
    const client = clientRejectingWith(400, {
      message:
        "Hay datos inválidos en el formulario. Revisa los campos marcados e intenta de nuevo.",
      details: [
        { field: "phone", message: "Ingresa un número de Bolivia válido." },
        { field: "names", message: "El nombre es obligatorio." },
      ],
    })

    await expect(client.put("/users/1")).rejects.toThrow()

    expect(toastError).toHaveBeenCalledWith(
      "Hay datos inválidos en el formulario. Revisa los campos marcados e intenta de nuevo.",
      {
        description:
          "Código 400 · Ingresa un número de Bolivia válido. · El nombre es obligatorio.",
      }
    )
  })

  it("no alarga el cartel con más de tres campos", async () => {
    const client = clientRejectingWith(400, {
      message: "Hay datos inválidos.",
      details: ["a", "b", "c", "d", "e"].map((field) => ({
        field,
        message: `Mal ${field}.`,
      })),
    })

    await expect(client.post("/students")).rejects.toThrow()

    expect(toastError.mock.calls[0][1]).toEqual({
      description: "Código 400 · Mal a. · Mal b. · Mal c. · y 2 más",
    })
  })

  it("ignora un detalle sin mensaje", async () => {
    const client = clientRejectingWith(400, {
      message: "Hay datos inválidos.",
      details: [{ field: "x", message: "  " }, "basura", null],
    })

    await expect(client.post("/students")).rejects.toThrow()

    expect(toastError.mock.calls[0][1]).toEqual({ description: "Código 400" })
  })
})
