import type { DiaSemana, TipoSesion } from "@/generated/prisma/enums";
import type { Sesion } from "@/lib/horarios";

export { DIAS } from "@/lib/horarios";

export const DIA_LABEL: Record<DiaSemana, string> = {
  LUNES: "Lunes", MARTES: "Martes", MIERCOLES: "Miércoles",
  JUEVES: "Jueves", VIERNES: "Viernes", SABADO: "Sábado",
};

export const DIA_CORTO: Record<DiaSemana, string> = {
  LUNES: "Lun", MARTES: "Mar", MIERCOLES: "Mié", JUEVES: "Jue", VIERNES: "Vie", SABADO: "Sáb",
};

export const SESION_CORTA: Record<TipoSesion, string> = { TEORIA: "T", LABORATORIO: "L" };

/** 480 → "08:00" */
export function hora(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** "Lun 08:00–10:00" */
export function franjaTexto(s: { dia: DiaSemana; inicio: number; fin: number }): string {
  return `${DIA_CORTO[s.dia]} ${hora(s.inicio)}–${hora(s.fin)}`;
}

/** Ordena sesiones por día y hora. */
export function ordenarSesiones<T extends Pick<Sesion, "dia" | "inicio">>(sesiones: T[]): T[] {
  const orden: DiaSemana[] = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"];
  return [...sesiones].sort((a, b) => orden.indexOf(a.dia) - orden.indexOf(b.dia) || a.inicio - b.inicio);
}

export function fechaCorta(d: Date): string {
  return d.toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export function fechaHora(d: Date): string {
  return d.toLocaleString("es-PE", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Lima" });
}

/** Date (columna DATE) → "2027-04-05" para <input type="date"> */
export function fechaInput(d: Date): string {
  return d.toISOString().slice(0, 10);
}
