// Evaluación de docentes candidatos para una sección (CU-DOC-02). Lógica pura, sin base de datos.
import { cubierta, type Franja, horasDe, solapa } from "@/lib/horarios";
import { franjaTexto } from "@/lib/formato";

export type SeccionEval = {
  idSeccion: number;
  idCurso: number;
  etiqueta: string; // "SIS301 G1"
  idDocente: number | null;
  sesiones: Franja[];
};

export type DocenteEval = {
  idDocente: number;
  nombre: string;
  maxHoras: number;
  disponibilidad: Franja[];
  preferencias: number[]; // id_curso
};

export type Candidato = {
  idDocente: number;
  nombre: string;
  compatible: boolean;
  preferido: boolean;
  horasAsignadas: number;
  maxHoras: number;
  motivos: string[];
};

/** Secciones ya asignadas a cada docente (excluyendo la sección evaluada). */
export function cargaPorDocente(secciones: SeccionEval[]): Map<number, SeccionEval[]> {
  const m = new Map<number, SeccionEval[]>();
  for (const s of secciones) {
    if (s.idDocente == null) continue;
    m.set(s.idDocente, [...(m.get(s.idDocente) ?? []), s]);
  }
  return m;
}

export function evaluar(seccion: SeccionEval, docente: DocenteEval, carga: Map<number, SeccionEval[]>): Candidato {
  const otras = (carga.get(docente.idDocente) ?? []).filter((s) => s.idSeccion !== seccion.idSeccion);
  const horasAsignadas = otras.reduce((h, s) => h + horasDe(s.sesiones), 0);
  const horasSeccion = horasDe(seccion.sesiones);
  const motivos: string[] = [];

  if (docente.disponibilidad.length === 0) {
    motivos.push("No declaró disponibilidad para el periodo");
  } else {
    const fuera = seccion.sesiones.filter((s) => !cubierta(docente.disponibilidad, s));
    if (fuera.length) motivos.push(`Fuera de su disponibilidad: ${fuera.map(franjaTexto).join(", ")}`);
  }

  for (const o of otras) {
    const cruce = seccion.sesiones.find((s) => o.sesiones.some((x) => solapa(s, x)));
    if (cruce) motivos.push(`Cruce con ${o.etiqueta} (${franjaTexto(cruce)})`);
  }

  if (horasAsignadas + horasSeccion > docente.maxHoras) {
    motivos.push(`Superaría su tope contractual: ${horasAsignadas} + ${horasSeccion} > ${docente.maxHoras} h`);
  }

  return {
    idDocente: docente.idDocente,
    nombre: docente.nombre,
    compatible: motivos.length === 0,
    preferido: docente.preferencias.includes(seccion.idCurso),
    horasAsignadas,
    maxHoras: docente.maxHoras,
    motivos,
  };
}

/** Candidatos ordenados: compatibles y afines primero, luego los menos cargados. */
export function rankear(candidatos: Candidato[]): Candidato[] {
  return [...candidatos].sort(
    (a, b) =>
      Number(b.compatible) - Number(a.compatible) ||
      Number(b.preferido) - Number(a.preferido) ||
      a.horasAsignadas / a.maxHoras - b.horasAsignadas / b.maxHoras ||
      a.nombre.localeCompare(b.nombre),
  );
}

/**
 * Asignación automática voraz: atiende primero las secciones con menos candidatos
 * y elige al docente afín menos cargado. Devuelve las asignaciones nuevas.
 */
export function asignarPendientes(secciones: SeccionEval[], docentes: DocenteEval[]): Map<number, number> {
  const estado = secciones.map((s) => ({ ...s }));
  const nuevas = new Map<number, number>();
  const sinSolucion = new Set<number>();
  const pendientes = () => estado.filter((s) => s.idDocente == null && !nuevas.has(s.idSeccion) && !sinSolucion.has(s.idSeccion));

  while (pendientes().length) {
    const carga = cargaPorDocente(estado);
    const opciones = pendientes().map((s) => ({
      s,
      cands: rankear(docentes.map((d) => evaluar(s, d, carga))).filter((c) => c.compatible),
    }));
    opciones.sort((a, b) => a.cands.length - b.cands.length);
    const { s, cands } = opciones[0];
    if (!cands.length) {
      sinSolucion.add(s.idSeccion);
      continue;
    }
    s.idDocente = cands[0].idDocente;
    nuevas.set(s.idSeccion, cands[0].idDocente);
  }
  return nuevas;
}
