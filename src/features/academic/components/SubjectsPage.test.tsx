import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { AxiosError, type AxiosResponse } from "axios"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SubjectsPage } from "./SubjectsPage"
import type { Subject } from "../types"

const matematicas: Subject = {
  id: "s-1",
  name: "Matemáticas",
  areaId: 4,
  areaName: "Ciencia Tecnología y Producción",
  technical: false,
  active: true,
}
const musica: Subject = {
  id: "s-2",
  name: "Música",
  areaId: 2,
  areaName: "Comunidad y Sociedad",
  technical: true,
  active: false,
}

const listCalls: string[] = []
const updateMutate = vi.fn()
const deactivateMutate = vi.fn()
const activateMutate = vi.fn()
const deleteMutate = vi.fn()
let isError = false

vi.mock("../hooks/useAcademic", () => ({
  useSubjectsAdmin: (_q: unknown, status: string) => {
    listCalls.push(status)
    const content =
      status === "inactive"
        ? [musica]
        : status === "all"
          ? [matematicas, musica]
          : [matematicas]
    return {
      data: isError
        ? undefined
        : { content, page: 0, size: 10, total: content.length, totalPages: 1 },
      isLoading: false,
      isFetching: false,
      isError,
      refetch: vi.fn(),
    }
  },
  useAllKnowledgeAreas: () => ({ data: { content: [] }, isLoading: false }),
  useCreateSubject: () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateSubject: () => ({
    mutate: updateMutate,
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useDeleteSubject: () => ({ mutate: deleteMutate, isPending: false }),
  useDeactivateSubject: () => ({ mutate: deactivateMutate, isPending: false }),
  useActivateSubject: () => ({ mutate: activateMutate, isPending: false }),
}))

beforeEach(() => {
  listCalls.length = 0
  updateMutate.mockClear()
  deactivateMutate.mockReset()
  activateMutate.mockReset()
  deleteMutate.mockReset()
  isError = false
})

async function pick(option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "Estado" }))
  await userEvent.click(await screen.findByRole("option", { name: option }))
}

describe("SubjectsPage status filter", () => {
  it("lists the active subjects by default and offers no reactivation", () => {
    render(<SubjectsPage />)
    expect(listCalls.at(-1)).toBe("active")
    expect(screen.getByText("Matemáticas")).toBeInTheDocument()
    expect(screen.queryByText("Música")).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /Reactivar/ })
    ).not.toBeInTheDocument()
  })

  it("shows the inactive subjects with their badge when asked", async () => {
    render(<SubjectsPage />)
    await pick("Inactivas")
    expect(listCalls.at(-1)).toBe("inactive")
    const card = screen.getByText("Música").closest("div.group") as HTMLElement
    expect(within(card).getByText("Inactiva")).toBeInTheDocument()
  })

  it("lists both kinds under Todas", async () => {
    render(<SubjectsPage />)
    await pick("Todas")
    expect(listCalls.at(-1)).toBe("all")
    expect(screen.getByText("Matemáticas")).toBeInTheDocument()
    expect(screen.getByText("Música")).toBeInTheDocument()
  })

  it("reactivates an inactive subject through its own endpoint", async () => {
    render(<SubjectsPage />)
    await pick("Inactivas")
    await userEvent.click(
      screen.getByRole("button", { name: "Reactivar Música" })
    )
    expect(activateMutate).toHaveBeenCalledWith("s-2")
    expect(updateMutate).not.toHaveBeenCalled()
  })

  it("says the list failed to load instead of claiming there are no subjects", () => {
    isError = true
    render(<SubjectsPage />)
    expect(screen.getByText(/No se pudieron cargar/)).toBeInTheDocument()
    expect(screen.queryByText("Sin materias.")).not.toBeInTheDocument()
  })
})

const conflict = (message: string) =>
  new AxiosError("409", AxiosError.ERR_BAD_REQUEST, undefined, null, {
    status: 409,
    statusText: "",
    headers: {},
    config: {},
    data: { message },
  } as AxiosResponse)

describe("SubjectsPage lifecycle actions", () => {
  // The API deactivates, it never deleted: the button said "Eliminar" and lied.
  it("calls the action Desactivar and confirms before deactivating", async () => {
    render(<SubjectsPage />)

    expect(
      screen.queryByRole("button", { name: "Eliminar Matemáticas" })
    ).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole("button", { name: "Desactivar Matemáticas" })
    )
    const dialog = await screen.findByRole("alertdialog")
    expect(within(dialog).getByText("Desactivar materia")).toBeInTheDocument()
    expect(deactivateMutate).not.toHaveBeenCalled()

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Desactivar" })
    )
    expect(deactivateMutate).toHaveBeenCalledWith("s-1", expect.anything())
  })

  it("explains that a hard delete needs a subject without history", async () => {
    render(<SubjectsPage />)
    await pick("Inactivas")

    await userEvent.click(
      screen.getByRole("button", { name: "Eliminar definitivamente Música" })
    )
    const dialog = await screen.findByRole("alertdialog")
    expect(
      within(dialog).getByText(/no tiene registros históricos/)
    ).toBeInTheDocument()

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Eliminar definitivamente" })
    )
    expect(deleteMutate).toHaveBeenCalledWith("s-2", expect.anything())
  })

  it("keeps the dialog open with the API's reason when the delete is refused", async () => {
    const reason =
      "La materia tiene registros históricos; desactívala en lugar de eliminarla."
    deleteMutate.mockImplementation((_id, options) =>
      options.onError(conflict(reason))
    )
    render(<SubjectsPage />)
    await pick("Inactivas")

    await userEvent.click(
      screen.getByRole("button", { name: "Eliminar definitivamente Música" })
    )
    const dialog = await screen.findByRole("alertdialog")
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Eliminar definitivamente" })
    )

    expect(await within(dialog).findByText(reason)).toBeInTheDocument()
  })
})
