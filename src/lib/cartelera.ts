import "server-only";
import type { DiaSemana } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

export type ClaseCartelera = {
  idHorario: number;
  dia: DiaSemana;
  inicio: number;
  fin: number;
  tipo: "TEORIA" | "LABORATORIO";
  codigoCurso: string;
  nombreCurso: string;
  seccion: string;
  docente: string;
  pabellon: string;
  aula: string;
};

/**
 * CU-INF-03: consulta de solo lectura que une HORARIO_CLASE ⋈ AULA ⋈ SECCION ⋈ CURSO ⋈ DOCENTE.
 * Solo publica secciones habilitadas del periodo vigente; no duplica datos en tablas auxiliares.
 */
export async function clasesPublicadas(): Promise<{ periodo: string | null; clases: ClaseCartelera[] }> {
  const periodo = await db.periodoAcademico.findFirst({ where: { esActual: true } });
  if (!periodo) return { periodo: null, clases: [] };

  const horarios = await db.horarioClase.findMany({
    where: { idAula: { not: null }, seccion: { idPeriodo: periodo.idPeriodo, estado: "HABILITADA" } },
    orderBy: [{ horaInicio: "asc" }],
    include: {
      aula: true,
      seccion: {
        include: {
          curso: { select: { codigoCurso: true, nombreCurso: true } },
          docente: { select: { nombres: true, apellidos: true } },
        },
      },
    },
  });

  return {
    periodo: periodo.codigo,
    clases: horarios.map((h) => ({
      idHorario: h.idHorario,
      dia: h.diaSemana,
      inicio: h.horaInicio,
      fin: h.horaFin,
      tipo: h.tipoSesion,
      codigoCurso: h.seccion.curso.codigoCurso,
      nombreCurso: h.seccion.curso.nombreCurso,
      seccion: h.seccion.codigoSeccion,
      docente: h.seccion.docente ? `${h.seccion.docente.nombres.split(" ")[0]} ${h.seccion.docente.apellidos.split(" ")[0]}` : "Por asignar",
      pabellon: h.aula!.pabellon,
      aula: h.aula!.numeroAula,
    })),
  };
}

const DIA_INGLES: Record<string, DiaSemana | null> = {
  Monday: "LUNES", Tuesday: "MARTES", Wednesday: "MIERCOLES", Thursday: "JUEVES",
  Friday: "VIERNES", Saturday: "SABADO", Sunday: null,
};

/** Día y minuto actuales en Lima (la cartelera se muestra en los pabellones de la FISI). */
export function ahoraEnLima(fecha = new Date()): { dia: DiaSemana | null; minuto: number } {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima", weekday: "long", hour: "numeric", minute: "numeric", hourCycle: "h23",
  }).formatToParts(fecha);
  const valor = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  return { dia: DIA_INGLES[valor("weekday")] ?? null, minuto: Number(valor("hour")) * 60 + Number(valor("minute")) };
}
