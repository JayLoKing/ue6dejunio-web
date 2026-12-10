import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { toast } from "sonner"

import { invalidateCourses } from "@/features/courses/hooks/useCourses"
import type { PageQuery } from "@/lib/types/pagination"

import { StudentDirectoryService } from "../services/studentDirectoryService"
import { StudentService } from "../services/studentService"
import type { WithdrawStudentRequest } from "../models/requests/withdraw-request"
import type { StudentDirectoryFilters } from "../types"

const DIRECTORY_KEY = ["students", "directory"]

/**
 * El directorio institucional.
 *
 * `keepPreviousData` porque los filtros se tocan de a uno: sin esto la tabla parpadea a vacío entre
 * cada elección, y la persona no sabe si el filtro no encontró nada o todavía está buscando.
 */
export function useStudentDirectory(
  filters: StudentDirectoryFilters,
  query: PageQuery
) {
  return useQuery({
    queryKey: [...DIRECTORY_KEY, filters, query],
    queryFn: () => StudentDirectoryService.search(filters, query),
    placeholderData: keepPreviousData,
  })
}

/**
 * La baja, desde donde se la decide.
 *
 * Invalida todo `["students"]` y no la fila: una baja cambia el estado del estudiante y cierra sus
 * inscripciones, así que cambia el directorio, la ficha, el movimiento matricular y el reporte de
 * quienes no volvieron. Además los cursos y padrones (`invalidateCourses`), que cuentan y listan al
 * estudiante, y el padrón del docente.
 */
export function useWithdrawStudent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; payload: WithdrawStudentRequest }) =>
      StudentService.withdraw(v.id, v.payload),
    onSuccess: () => {
      toast.success("Estudiante dado de baja.")
      void qc.invalidateQueries({ queryKey: ["students"] })
      void qc.invalidateQueries({ queryKey: ["teachers"] })
      invalidateCourses(qc)
    },
  })
}

/**
 * La reincorporación de un retirado.
 *
 * Invalida todo `["students"]`: cambia el directorio, la ficha, el movimiento matricular y el
 * reporte de quienes no volvieron. Además los cursos y padrones (`invalidateCourses`) y el padrón
 * del docente, porque el estudiante reaparece en ellos.
 *
 * Sin toast de error: el interceptor ya muestra el mensaje de la API.
 */
export function useReinstateStudent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; courseId?: string }) =>
      StudentService.reinstate(
        v.id,
        v.courseId ? { id_course: v.courseId } : {}
      ),
    onSuccess: () => {
      toast.success("Estudiante reincorporado.")
      void qc.invalidateQueries({ queryKey: ["students"] })
      void qc.invalidateQueries({ queryKey: ["teachers"] })
      invalidateCourses(qc)
    },
  })
}
