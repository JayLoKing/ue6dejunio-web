import { z } from "zod"

/**
 * Pone en castellano los mensajes que zod escribe solo.
 *
 * zod v4 trae sus mensajes en inglés ("Too big: expected string to have <=3 characters") y los
 * usa en cada regla que no lleva el suyo: un `.max()` o un `.int()` sin texto se lo mostraba así
 * a quien llenaba el formulario. El mensaje propio de una regla sigue ganando; esto sólo cambia lo
 * que queda debajo.
 *
 * Se carga por su efecto, una vez: desde `main.tsx` antes que cualquier esquema, y desde el setup
 * de las pruebas para que lo que afirman sea lo que se ve.
 */
z.config(z.locales.es())
