import { beforeEach, describe, expect, it, vi } from "vitest"

const get = vi.hoisted(() => vi.fn())
vi.mock("@/lib/axios", () => ({ httpClient: { get } }))

import { ScoreSheetService } from "./assessmentService"

const sheet = {
  classGroupId: "cg-1",
  trimester: 2,
  criteria: [],
  events: [],
  scores: [],
}

beforeEach(() => {
  vi.clearAllMocks()
  get.mockResolvedValue({ data: sheet })
})

/**
 * La hoja de una materia sale en un solo pedido. Antes eran uno por criterio, uno por ítem y uno
 * por criterio directo: unos treinta por materia, y quien cambiaba rápido de materia chocaba con
 * el límite de la API.
 */
describe("ScoreSheetService.get", () => {
  it("pide la hoja con el grupo y el trimestre como parámetros", async () => {
    await ScoreSheetService.get("cg-1", 2)

    expect(get).toHaveBeenCalledOnce()
    expect(get).toHaveBeenCalledWith(
      "/assessment-scores/sheet",
      expect.objectContaining({
        params: { id_class_group: "cg-1", trimester: 2 },
      })
    )
  })

  it("devuelve el cuerpo tal como llega", async () => {
    await expect(ScoreSheetService.get("cg-1", 2)).resolves.toEqual(sheet)
  })
})
