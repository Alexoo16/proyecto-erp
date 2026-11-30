// Lógica pura de franjas horarias (sin base de datos), compartida por servidor, cliente y pruebas.
import type { DiaSemana, TipoSesion } from "@/generated/prisma/enums";

export const DIAS: DiaSemana[] = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"];

export type Franja = { dia: DiaSemana; inicio: number; fin: number }; // minutos desde 00:00
export type Sesion = Franja & { tipo: TipoSesion };

/** RN-04: dos franjas se cruzan si comparten al menos un minuto el mismo día. */
export function solapa(a: Franja, b: Franja): boolean {
  return a.dia === b.dia && a.inicio < b.fin && b.inicio < a.fin;
}

/** La franja `s` cabe completa dentro de alguno de los rangos declarados. */
export function cubierta(rangos: Franja[], s: Franja): boolean {
  return rangos.some((r) => r.dia === s.dia && r.inicio <= s.inicio && s.fin <= r.fin);
}

export function horasDe(franjas: Franja[]): number {
  return franjas.reduce((h, f) => h + (f.fin - f.inicio) / 60, 0);
}

/** Celdas de una hora ("LUNES-8") → rangos contiguos por día. */
export function celdasARangos(celdas: string[]): Franja[] {
  const porDia = new Map<DiaSemana, number[]>();
  for (const c of celdas) {
    const [dia, h] = c.split("-");
    if (!DIAS.includes(dia as DiaSemana)) continue;
    const hora = Number(h);
    if (!Number.isInteger(hora) || hora < 0 || hora > 23) continue;
    porDia.set(dia as DiaSemana, [...(porDia.get(dia as DiaSemana) ?? []), hora]);
  }
  const rangos: Franja[] = [];
  for (const dia of DIAS) {
    const horas = [...new Set(porDia.get(dia) ?? [])].sort((a, b) => a - b);
    let inicio: number | null = null;
    horas.forEach((h, i) => {
      if (inicio === null) inicio = h;
      if (horas[i + 1] !== h + 1) {
        rangos.push({ dia, inicio: inicio * 60, fin: (h + 1) * 60 });
        inicio = null;
      }
    });
  }
  return rangos;
}

export function rangosACeldas(rangos: Franja[]): string[] {
  return rangos.flatMap((r) => {
    const celdas: string[] = [];
    for (let m = r.inicio; m < r.fin; m += 60) celdas.push(`${r.dia}-${m / 60}`);
    return celdas;
  });
}

// ───────────────────── Propuesta de franjas para la oferta (M1) ─────────────────────

/** Turnos por número de sección: G1 en la mañana, G2 en la tarde-noche, G3 otra vez en la mañana… */
export const TURNOS = [
  { nombre: "Mañana", desde: 8 * 60, hasta: 14 * 60 },
  { nombre: "Tarde-noche", desde: 14 * 60, hasta: 22 * 60 },
];
const JORNADA = { desde: 8 * 60, hasta: 22 * 60 };

/** Sesiones semanales de un curso: teoría de 4+ horas se parte en dos, laboratorio en una. */
export function sesionesDelCurso(horasTeoria: number, horasLab: number): { tipo: TipoSesion; horas: number }[] {
  const s: { tipo: TipoSesion; horas: number }[] = [];
  if (horasTeoria >= 4) s.push({ tipo: "TEORIA", horas: Math.ceil(horasTeoria / 2) }, { tipo: "TEORIA", horas: Math.floor(horasTeoria / 2) });
  else if (horasTeoria > 0) s.push({ tipo: "TEORIA", horas: horasTeoria });
  if (horasLab > 0) s.push({ tipo: "LABORATORIO", horas: horasLab });
  return s.sort((a, b) => b.horas - a.horas);
}

export type SeccionAProgramar = { clave: string; ciclo: number; grupo: number; horasTeoria: number; horasLab: number };

/**
 * Propone franjas para cada sección de modo que:
 *  - las secciones del mismo ciclo y grupo no se crucen (un alumno regular puede llevar todo su ciclo);
 *  - dos sesiones de la misma sección no caigan el mismo día;
 *  - en ninguna hora haya más sesiones de un tipo que ambientes disponibles de ese tipo,
 *    para que la programación de aulas (M3) siempre tenga solución.
 */
export function proponerFranjas(
  secciones: SeccionAProgramar[],
  capacidad: Record<TipoSesion, number>,
): Map<string, Sesion[]> {
  const ocupacion = new Map<string, number>();
  const porCohorte = new Map<string, Sesion[]>();
  const resultado = new Map<string, Sesion[]>();
  const libre = (s: Sesion) => {
    for (let m = s.inicio; m < s.fin; m += 60) {
      if ((ocupacion.get(`${s.dia}-${m}-${s.tipo}`) ?? 0) >= capacidad[s.tipo]) return false;
    }
    return true;
  };

  const orden = [...secciones].sort((a, b) => a.ciclo - b.ciclo || a.grupo - b.grupo || (b.horasTeoria + b.horasLab) - (a.horasTeoria + a.horasLab));
  const indiceEnCohorte = new Map<string, number>();

  for (const sec of orden) {
    const cohorte = `${sec.ciclo}-${sec.grupo}`;
    const k = indiceEnCohorte.get(cohorte) ?? 0;
    indiceEnCohorte.set(cohorte, k + 1);
    const turno = TURNOS[(sec.grupo - 1) % TURNOS.length];
    const propias: Sesion[] = [];
    const ocupadas = porCohorte.get(cohorte) ?? [];

    for (const { tipo, horas } of sesionesDelCurso(sec.horasTeoria, sec.horasLab)) {
      const dur = horas * 60;
      // Rotar días y horas reparte la carga y evita amontonar todo el lunes a las 8.
      // Lunes a viernes rotados; el sábado solo si no queda otra opción.
      const habiles = DIAS.slice(0, 5);
      const desplazDia = (sec.ciclo * 2 + k * 2) % habiles.length;
      const dias = [...habiles.map((_, i) => habiles[(i + desplazDia) % habiles.length]), "SABADO" as const];
      let elegida: Sesion | null = null;

      for (const ventana of [turno, JORNADA]) {
        const inicios: number[] = [];
        for (let m = ventana.desde; m + dur <= ventana.hasta; m += 60) inicios.push(m);
        const desplazHora = inicios.length ? (sec.ciclo + k) % inicios.length : 0;
        const horasOrden = inicios.map((_, i) => inicios[(i + desplazHora) % inicios.length]);

        for (const permitirMismoDia of [false, true]) {
          for (const dia of dias) {
            if (!permitirMismoDia && propias.some((p) => p.dia === dia)) continue;
            for (const inicio of horasOrden) {
              const s: Sesion = { dia, inicio, fin: inicio + dur, tipo };
              if (propias.some((p) => solapa(p, s)) || ocupadas.some((o) => solapa(o, s)) || !libre(s)) continue;
              elegida = s;
              break;
            }
            if (elegida) break;
          }
          if (elegida) break;
        }
        if (elegida) break;
      }

      if (!elegida) throw new Error(`No hay franjas disponibles para la sección ${sec.clave}`);
      propias.push(elegida);
      ocupadas.push(elegida);
      for (let m = elegida.inicio; m < elegida.fin; m += 60) {
        const key = `${elegida.dia}-${m}-${elegida.tipo}`;
        ocupacion.set(key, (ocupacion.get(key) ?? 0) + 1);
      }
    }
    porCohorte.set(cohorte, ocupadas);
    resultado.set(sec.clave, propias);
  }
  return resultado;
}
