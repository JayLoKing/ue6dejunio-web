export type Gender = "M" | "F"

/**
 * Un estudiante como lo recibe la API al inscribirlo.
 *
 * Sólo los nombres son obligatorios: la nómina de la escuela (.xlsx) trae el nombre y nada más, y el
 * RUDE, el carnet, la fecha y el género se completan después con la nómina del SIE o a mano. Un
 * campo ausente viaja omitido, que la API toma como vacío.
 */
export interface StudentPayload {
  rudeCode?: string
  identityCard?: string
  names: string
  lastNames: string
  birthDate?: string
  gender?: Gender
}

export interface ParsedStudentRow extends StudentPayload {
  rowIndex: number
  rawFullName: string
  fullName: string
  /** La fecha del archivo que no es un día real, tal como venía; la fila entra sin fecha. */
  invalidBirthDate?: string
}

/** El curso que dice la cabecera de la nómina, con los nombres que usa el catálogo de cursos. */
export interface RosterHeader {
  grade: string
  parallel: string
  year: number
}

/** La nómina leída: el curso que dice su cabecera (null si no se pudo leer) y sus filas. */
export interface ParsedRoster {
  header: RosterHeader | null
  rows: ParsedStudentRow[]
}

/** Una fila de la planilla que no se pudo importar, con su número de fila en la hoja. */
export interface RejectedNominaRow {
  rowNumber: number
  rawFullName: string
  reason: string
}

/**
 * Un curso de la nómina de la escuela (.xlsx): la planilla apila todos los cursos en una hoja, uno
 * debajo del otro, cada uno abierto por su línea "CURSO: PRIMERO A".
 *
 * `grade` va con los nombres del catálogo ("Inicial", "Primero"…), igual que `RosterHeader`. No
 * hay año: el título de la planilla dice una gestión que no es la suya.
 */
export interface NominaBlock {
  grade: string
  parallel: string
  rows: ParsedStudentRow[]
  rejected: RejectedNominaRow[]
}

/** Un curso de la lista del SIE de toda la unidad, con sus estudiantes numerados desde 1. */
export interface SchoolRosterBlock {
  grade: string
  parallel: string
  rows: ParsedStudentRow[]
}

/**
 * La lista del SIE de toda la unidad ("Estudiantes inscritos - Gestión"): todos los cursos en un
 * solo PDF. La gestión es la del documento (null si no se pudo leer); cada bloque es un curso.
 */
export interface SchoolRoster {
  year: number | null
  blocks: SchoolRosterBlock[]
}

/** Lo que salió de leer el archivo elegido, según su formato. */
export type ParsedEnrollFile =
  | { kind: "pdf"; roster: ParsedRoster }
  | { kind: "pdf-school"; roster: SchoolRoster }
  | { kind: "xlsx"; blocks: NominaBlock[] }

/** Un estudiante como lo muestra el padrón: lo justo para una fila de la tabla. */
export interface StudentRow {
  courseEnrollmentId: string
  /** El estudiante, no su inscripción: es por quien se pregunta al abrir el motivo de la baja. */
  studentId: string
  /** Null en quien se inscribió sólo con el nombre (la planilla de la escuela). */
  rudeCode: string | null
  identityCard: string | null
  fullName: string
  status: string
  /** Le falta RUDE, carnet, fecha de nacimiento o género. */
  incomplete: boolean
}

/**
 * La ficha del estudiante, con lo que dice su último cambio de estado.
 *
 * Sólo se pide al abrir el detalle: el padrón muestra el estado, no la explicación, y traer el
 * motivo de cada fila sería cargar en cada listado algo que casi nadie va a leer.
 */
export interface StudentDetail {
  id: string
  rudeCode: string | null
  identityCard: string | null
  names: string
  lastNames: string
  /** yyyy-MM-dd, tal como lo manda la API: se muestra y se edita como texto, nunca como `Date`. */
  birthDate: string | null
  gender: Gender | null
  /** Le falta RUDE, carnet, fecha de nacimiento o género. */
  incomplete: boolean
  status: string
  /** La categoría: "Retiro Voluntario", "Transferencia" u "Otro". */
  statusReason: string | null
  /** Lo que escribió el Director, cuando la categoría no alcanzaba. */
  statusNote: string | null
  statusChangedAt: string | null
  statusChangedById: string | null
  statusChangedByName: string | null
}

/** Qué estudiantes pide el directorio. Sin elegir, los que siguen en el padrón. */
export type StudentDirectoryScope = "ACTIVE" | "WITHDRAWN" | "ALL"

/**
 * Lo que la persona eligió en los filtros del directorio.
 *
 * `academicYearId` en null significa "no elegí ninguna", y el backend responde por la gestión
 * actual. No existe "todas": una vista que junta todas las gestiones muestra al mismo estudiante
 * una vez por año cursado.
 */
export interface StudentDirectoryFilters {
  q: string
  gradeId: number | null
  parallelId: number | null
  academicYearId: number | null
  /**
   * Acota a un curso. No es un filtro que se elija: lo fija la pantalla que pregunta desde adentro
   * de un curso. Un curso pertenece a una sola gestión, así que además la fija.
   */
  courseId: string | null
  scope: StudentDirectoryScope
}

export const EMPTY_DIRECTORY_FILTERS: StudentDirectoryFilters = {
  q: "",
  gradeId: null,
  parallelId: null,
  academicYearId: null,
  courseId: null,
  scope: "ACTIVE",
}

/**
 * Los tres motivos de baja que acepta el backend, en las palabras que guarda.
 *
 * `needsItsOwnWords` es el espejo del enum de la API: "Otro" es la categoría para un motivo que
 * esta lista no tiene, así que sola no dice nada y la nota pasa a ser obligatoria.
 */
export const WITHDRAWAL_REASONS = [
  "Retiro Voluntario",
  "Transferencia",
  "Otro",
] as const

export type WithdrawalReason = (typeof WITHDRAWAL_REASONS)[number]

export const REASON_NEEDS_NOTE: WithdrawalReason = "Otro"

/** Una materia que dicta el docente, con el paralelo en el que la dicta. */
export interface TeacherSubject {
  subjectId: string
  subjectName: string
  classGroupId: string
}

/**
 * Una fila de `byMonth` en el resumen de movimiento matricular.
 *
 * Sólo aparecen los meses con movimiento: una gestión que arrancó en febrero no trae enero en
 * ceros, porque un cero inventado diría que la escuela ya funcionaba y estaba quieta, cuando en
 * realidad todavía no había empezado.
 */
export interface StudentMovementMonth {
  year: number
  month: number
  enrolled: number
  withdrawn: number
}

/**
 * Una fila de `byReason` en el resumen de movimiento matricular.
 *
 * `reason` es nullable de verdad: una baja registrada antes de la migración V14, que agregó la
 * columna, no tiene motivo. No convertir a string vacío ni a una categoría inventada.
 */
export interface StudentMovementReason {
  reason: string | null
  students: number
}

/**
 * El resumen de movimiento matricular de una gestión (GET /students/movement-summary). Sólo
 * Dirección y Secretaría.
 *
 * El parámetro de gestión es opcional: sin él, la API responde por la gestión actual.
 */
export interface StudentMovementSummary {
  byMonth: StudentMovementMonth[]
  byReason: StudentMovementReason[]
}
