import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi, beforeEach } from "vitest"

const useScoreSheet = vi.hoisted(() => vi.fn())
const deleteEvent = vi.hoisted(() => vi.fn())
const noopMutation = vi.hoisted(() => () => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isPending: false,
}))

vi.mock("../hooks/useAssessment", () => ({
  useScoreSheet,
  useCreateCriterion: noopMutation,
  useUpdateCriterion: noopMutation,
  useDeleteCriterion: noopMutation,
  useCreateEvent: noopMutation,
  useDeleteEvent: () => ({ mutate: deleteEvent, isPending: false }),
}))

/**
 * El Link de TanStack necesita un router montado; acá sólo interesa si el enlace existe.
 *
 * Reenvía las props que le llegan. El botón usa `asChild`, así que el `title` que la prueba busca
 * baja hasta este elemento: un mock que sólo pintara `children` lo perdería, y entonces las
 * pruebas que exigen que el botón NO esté pasarían aunque el botón estuviera.
 */
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to: _to,
    params: _params,
    search: _search,
    ...rest
  }: {
    children: React.ReactNode
    to?: string
    params?: unknown
    search?: unknown
  }) => (
    // Con `href`: un ancla sin él no tiene rol `link`, y la prueba lo busca por rol.
    <a href="#" {...rest}>
      {children}
    </a>
  ),
}))

import { CriteriaManager } from "./CriteriaManager"

const CLASS_GROUP = "cg-1"

const criterion = (id: string, name: string, activityName: string | null) => ({
  id,
  classGroupId: CLASS_GROUP,
  dimension: "Knowing" as const,
  name,
  activityName,
  trimester: 1,
  curriculumPlanId: null,
})

const event = (id: string, criterionId: string, title: string) => ({
  id,
  criterionId,
  classGroupId: CLASS_GROUP,
  title,
})

/**
 * Lo que devuelve `useScoreSheet` ya indexado: los criterios y sus ítems llegan en el mismo
 * pedido que las notas, el mismo que hace la pestaña de notas de la hoja.
 */
const sheet = (
  criteria: ReturnType<typeof criterion>[],
  eventsByCriterion: Record<string, ReturnType<typeof event>[]> = {},
  state: Partial<{
    isLoading: boolean
    isError: boolean
    isPlaceholderData: boolean
  }> = {}
) => ({
  criteria,
  eventsByCriterion,
  eventMatrix: {},
  directMatrix: {},
  isLoading: false,
  isError: false,
  isPlaceholderData: false,
  refetch: vi.fn(),
  ...state,
})

beforeEach(() => {
  vi.clearAllMocks()
})

const notesLink = (name: string) =>
  screen.queryByRole("link", { name: `Notas del criterio ${name}` })

describe("CriteriaManager", () => {
  /**
   * Un criterio de calificación directa lleva la nota sobre sí mismo, y eso se escribe en Notas.
   *
   * La página de criterio existe para calificar los ítems de una actividad. Ofrecerla en un
   * criterio que no tiene ítems abre un segundo lugar para escribir el mismo número, y el docente
   * no tiene cómo saber cuál de los dos es el bueno.
   */
  it("no ofrece la página de notas en un criterio de calificación directa", () => {
    useScoreSheet.mockReturnValue(sheet([criterion("c-1", "test1", null)]))

    render(<CriteriaManager classGroupId={CLASS_GROUP} trimester={1} />)

    expect(screen.getByText("test1")).toBeInTheDocument()
    expect(notesLink("test1")).toBeNull()
  })

  it("sí la ofrece en un criterio con actividad", () => {
    useScoreSheet.mockReturnValue(
      sheet([criterion("c-2", "Lectura Didactica", "Control de lectura")], {
        "c-2": [event("e-1", "c-2", "Cuento 1")],
      })
    )

    render(<CriteriaManager classGroupId={CLASS_GROUP} trimester={1} />)

    expect(notesLink("Lectura Didactica")).toBeInTheDocument()
  })

  /**
   * Los criterios anteriores a `activityName` lo traen en null y aun así tienen ítems. Tener ítems
   * es lo que define al criterio de actividad, no el nombre.
   */
  it("la ofrece en un criterio viejo que tiene ítems y no nombre de actividad", () => {
    useScoreSheet.mockReturnValue(
      sheet([criterion("c-3", "Antiguo", null)], {
        "c-3": [event("e-2", "c-3", "Tema 1")],
      })
    )

    render(<CriteriaManager classGroupId={CLASS_GROUP} trimester={1} />)

    expect(notesLink("Antiguo")).toBeInTheDocument()
  })

  /**
   * Mientras llega el trimestre nuevo se ven los criterios del anterior: todavía no se sabe qué
   * criterios ni qué ítems tiene este.
   *
   * Mostrar el botón y sacarlo cuando llega la respuesta es peor que no mostrarlo: el docente
   * alcanza a apretarlo, y lo lleva a un criterio de otro trimestre.
   */
  it("no lo ofrece mientras muestra el trimestre anterior", () => {
    useScoreSheet.mockReturnValue(
      sheet(
        [criterion("c-4", "Cargando", "Control de lectura")],
        { "c-4": [event("e-4", "c-4", "Cuento 1")] },
        { isPlaceholderData: true }
      )
    )

    render(<CriteriaManager classGroupId={CLASS_GROUP} trimester={1} />)

    expect(notesLink("Cargando")).toBeNull()
  })

  it("no lo ofrece en solo lectura, ni con actividad", () => {
    useScoreSheet.mockReturnValue(
      sheet([criterion("c-5", "Lectura", "Control de lectura")], {
        "c-5": [event("e-3", "c-5", "Cuento 1")],
      })
    )

    render(
      <CriteriaManager classGroupId={CLASS_GROUP} trimester={1} readOnly />
    )

    expect(notesLink("Lectura")).toBeNull()
  })

  /** Una lista vacía no puede decir lo mismo que un pedido que falló. */
  it("avisa que no pudo cargar, en lugar de mostrar las dimensiones sin criterios", () => {
    useScoreSheet.mockReturnValue(sheet([], {}, { isError: true }))

    render(<CriteriaManager classGroupId={CLASS_GROUP} trimester={1} />)

    expect(
      screen.getByText(/no se pudieron cargar los criterios/i)
    ).toBeInTheDocument()
    expect(screen.queryByText("Sin criterios.")).toBeNull()
  })

  it("pide la hoja del grupo y el trimestre que recibe", () => {
    useScoreSheet.mockReturnValue(sheet([]))

    render(<CriteriaManager classGroupId={CLASS_GROUP} trimester={3} />)

    expect(useScoreSheet).toHaveBeenCalledWith(CLASS_GROUP, 3)
  })

  /** One click on the × used to delete the item with its scores, with no way back. */
  it("pide confirmación antes de quitar un ítem de la actividad", async () => {
    useScoreSheet.mockReturnValue(
      sheet([criterion("c-2", "Lectura", "Control de lectura")], {
        "c-2": [
          event("e-1", "c-2", "Cuento 1"),
          event("e-2", "c-2", "Cuento 2"),
        ],
      })
    )
    render(<CriteriaManager classGroupId={CLASS_GROUP} trimester={1} />)

    await userEvent.click(
      screen.getByRole("button", { name: "Quitar criterio Cuento 1" })
    )
    expect(deleteEvent).not.toHaveBeenCalled()

    const dialog = await screen.findByRole("alertdialog")
    expect(within(dialog).getByText(/Cuento 1/)).toBeInTheDocument()
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Quitar" })
    )

    expect(deleteEvent).toHaveBeenCalledWith("e-1", expect.anything())
  })
})
