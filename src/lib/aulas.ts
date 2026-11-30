// CU-INF-02: evaluación y asignación de ambientes a sesiones. Lógica pura, sin base de datos.
import type { EstadoOperativo, TipoAmbiente } from "@/generated/prisma/enums";
import { franjaTexto } from "@/lib/formato";
import { type Sesion, solapa } from "@/lib/horarios";

export type AulaEval = {
  idAula: number;
  nombre: string; // "Nuevo · Lab Software 1"
  aforo: number;
  tipo: TipoAmbiente;
  estado: EstadoOperativo;
};

export type SesionEval = Sesion & {
  idHorario: number;
  idSeccion: number;
  etiqueta: string; // "SIS301 G1"
  nombreCurso: string;
  vacantes: number;
  idAula: number | null;
};

export type AulaCandidata = { idAula: number; nombre: string; aforo: number; apta: boolean; afin: boolean; motivos: string[] };

// Laboratorios especializados y los cursos que los aprovechan. Los demás laboratorios son de uso general.
const ESPECIALIDADES: { aula: string; cursos: string[] }[] = [
  { aula: "Física", cursos: ["Física"] },
  { aula: "Redes", cursos: ["Redes", "Seguridad", "Distribuidos"] },
  { aula: "Base de Datos", cursos: ["Base de Datos", "Diseño de Sistemas"] },
  { aula: "Hardware", cursos: ["Digitales", "Arquitectura"] },
];

/** 2 = laboratorio de su especialidad, 1 = ambiente de uso general, 0 = laboratorio de otra especialidad. */
export function afinidad(aula: AulaEval, nombreCurso: string): number {
  const esp = ESPECIALIDADES.find((e) => aula.nombre.includes(e.aula));
  if (!esp) return 1;
  return esp.cursos.some((c) => nombreCurso.includes(c)) ? 2 : 0;
}

export function evaluarAula(sesion: SesionEval, aula: AulaEval, todas: SesionEval[]): AulaCandidata {
  const motivos: string[] = [];
  if (aula.tipo !== sesion.tipo) {
    motivos.push(sesion.tipo === "LABORATORIO" ? "Es un aula de teoría; la sesión es de laboratorio" : "Es un laboratorio; la sesión es de teoría");
  }
  if (aula.estado !== "HABILITADO") motivos.push("En mantenimiento");
  if (aula.aforo < sesion.vacantes) motivos.push(`Aforo ${aula.aforo} menor que ${sesion.vacantes} vacantes (RN-03)`);
  const choque = todas.find((o) => o.idHorario !== sesion.idHorario && o.idAula === aula.idAula && solapa(o, sesion));
  if (choque) motivos.push(`Ocupada por ${choque.etiqueta} (${franjaTexto(choque)}) (RN-04)`);
  return {
    idAula: aula.idAula, nombre: aula.nombre, aforo: aula.aforo, apta: motivos.length === 0,
    afin: afinidad(aula, sesion.nombreCurso) === 2, motivos,
  };
}

/**
 * Aptas primero; luego el laboratorio de su especialidad, los de uso general y al final los de otra
 * especialidad; y entre iguales, el de menor aforo suficiente (mejor ajuste, deja libres los grandes).
 */
export function candidatasPara(sesion: SesionEval, aulas: AulaEval[], todas: SesionEval[]): AulaCandidata[] {
  const af = new Map(aulas.map((a) => [a.idAula, afinidad(a, sesion.nombreCurso)]));
  return aulas
    .map((a) => evaluarAula(sesion, a, todas))
    .sort((a, b) =>
      Number(b.apta) - Number(a.apta) || af.get(b.idAula)! - af.get(a.idAula)! ||
      a.aforo - b.aforo || a.nombre.localeCompare(b.nombre));
}

/**
 * Asignación automática: recorre las sesiones sin aula por día y hora de inicio y elige el primer
 * ambiente apto según candidatasPara. Devuelve idHorario → idAula para las que encontró lugar.
 */
export function asignarAulasPendientes(sesiones: SesionEval[], aulas: AulaEval[]): Map<number, number> {
  const estado = sesiones.map((s) => ({ ...s }));
  const nuevas = new Map<number, number>();
  const orden = estado
    .filter((s) => s.idAula == null)
    .sort((a, b) => a.dia.localeCompare(b.dia) || a.inicio - b.inicio || b.vacantes - a.vacantes);
  for (const s of orden) {
    const mejor = candidatasPara(s, aulas, estado).find((c) => c.apta);
    if (!mejor) continue;
    s.idAula = mejor.idAula;
    nuevas.set(s.idHorario, mejor.idAula);
  }
  return nuevas;
}

/** CU-INF-02 FA-1: sugerencia cuando ningún ambiente libre tiene aforo suficiente. */
export function sugerenciaSinAula(sesion: SesionEval, aulas: AulaEval[]): string {
  const delTipo = aulas.filter((a) => a.tipo === sesion.tipo && a.estado === "HABILITADO");
  const maxAforo = Math.max(0, ...delTipo.map((a) => a.aforo));
  if (maxAforo < sesion.vacantes) {
    return `Ningún ${sesion.tipo === "LABORATORIO" ? "laboratorio" : "aula"} operativo tiene aforo para ${sesion.vacantes} vacantes: desdobla la sección en dos grupos o reubícala en el Aula Magna.`;
  }
  return "Todos los ambientes adecuados están ocupados en esa franja: libera otra sesión o cambia la franja de la sección.";
}
