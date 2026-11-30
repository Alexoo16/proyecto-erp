import "server-only";
import { ReglaError } from "@/lib/regla";

export { ReglaError };

// Traduce los errores de PostgreSQL (vía Prisma 7 + adaptador pg) a mensajes para el usuario.
// Los triggers ya devuelven mensajes con el código de la regla (RN-xx, RI-xx, CU-xx).

const RESTRICCIONES: Record<string, string> = {
  aula_pabellon_numero_aula_key: "Ya existe un aula con ese número en el mismo pabellón (CU-ADM-02 FA-1).",
  ck_aula_aforo: "El aforo debe ser un entero mayor a cero.",
  curso_id_plan_codigo_curso_key: "Ya existe un curso con ese código en el plan de estudios.",
  ck_curso_creditos: "Los créditos deben ser mayores a cero.",
  ck_curso_ciclo: "El ciclo debe estar entre 1 y 10.",
  ck_curso_horas: "El curso debe tener al menos una hora de teoría o de laboratorio.",
  ck_prerrequisito_no_reflexivo: "Un curso no puede ser prerrequisito de sí mismo.",
  docente_codigo_docente_key: "Ya existe un docente con ese código.",
  docente_correo_institucional_key: "Ya existe un docente con ese correo institucional.",
  estudiante_codigo_estudiante_key: "Ya existe un estudiante con ese código.",
  estudiante_correo_institucional_key: "Ya existe un estudiante con ese correo institucional.",
  usuario_correo_key: "Ese correo ya está registrado como usuario del sistema.",
  ck_docente_horas: "Las horas lectivas máximas deben ser mayores a cero.",
  ck_periodo_fechas: "La fecha de inicio debe ser anterior a la de fin.",
  ck_periodo_creditos: "Los créditos mínimos deben ser positivos y no mayores que los máximos.",
  ck_periodo_ratio: "El número de alumnos por sección debe ser mayor a cero.",
  ck_estudiante_promedio: "El promedio debe estar entre 0 y 20.",
  ex_horario_aula_solape: "RN-04: el aula ya está ocupada en esa franja por otra sesión (CU-INF-02 FA-2).",
  ex_disponibilidad_solape: "Hay franjas de disponibilidad que se superponen.",
  ck_seccion_docente: "RN-02: una sección asignada o habilitada debe tener docente.",
  ck_seccion_vacantes: "RN-05: las vacantes ocupadas no pueden superar las vacantes totales.",
  matricula_id_estudiante_id_periodo_key: "Ya tienes una matrícula registrada en este periodo.",
  ux_detalle_activo: "Ya estás inscrito en esa sección.",
};

/** Resultado de error para una Server Action a partir de cualquier excepción. */
export function fallo(e: unknown): { ok: false; error: string } {
  return { ok: false, error: e instanceof ReglaError ? e.message : mensajeDeError(e) };
}

type CausaAdaptador = {
  originalCode?: string;
  originalMessage?: string;
  message?: string;
  constraint?: { index?: string };
};

function causa(e: unknown): CausaAdaptador | undefined {
  const meta = (e as { meta?: { driverAdapterError?: { cause?: CausaAdaptador } } })?.meta;
  return meta?.driverAdapterError?.cause;
}

export function mensajeDeError(e: unknown, opciones: { enUso?: string } = {}): string {
  const c = causa(e);
  const texto = c?.originalMessage ?? c?.message ?? (e instanceof Error ? e.message : "");

  const regla = /\b((?:RN|RI|CU)-[\w.-]+:[^\n`]*)/.exec(texto);
  if (regla) return regla[1].trim();

  const restriccion = c?.constraint?.index ?? /constraint "([^"]+)"/.exec(texto)?.[1];
  if (restriccion && RESTRICCIONES[restriccion]) return RESTRICCIONES[restriccion];

  const codigo = (e as { code?: string })?.code;
  if (codigo === "P2003" || c?.originalCode === "23503") {
    return opciones.enUso ?? "No se puede eliminar: otros registros dependen de este (integridad referencial).";
  }
  if (codigo === "P2002" || c?.originalCode === "23505") return "Ya existe un registro con esos datos.";
  if (codigo === "P2025") return "El registro ya no existe. Recarga la página.";

  console.error(e);
  return "Ocurrió un error inesperado. Intenta nuevamente.";
}
