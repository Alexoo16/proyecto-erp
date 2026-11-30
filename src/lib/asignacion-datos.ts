import type { Prisma } from "@/generated/prisma/client";
import type { DocenteEval, SeccionEval } from "@/lib/asignacion";
import type { Sesion } from "@/lib/horarios";

export type SeccionAsignacion = SeccionEval & {
  codigoCurso: string;
  nombreCurso: string;
  ciclo: number;
  vacantes: number;
  estado: string;
  sesiones: Sesion[];
};

export type DocenteAsignacion = DocenteEval & { codigo: string; contrato: string };

/** Estado completo de la asignación de un periodo. Acepta una transacción para leer con bloqueo. */
export async function cargarAsignacion(tx: Prisma.TransactionClient, idPeriodo: number) {
  const [secciones, docentes] = await Promise.all([
    tx.seccion.findMany({
      where: { idPeriodo, estado: { not: "CERRADA" } },
      orderBy: [{ curso: { cicloNivel: "asc" } }, { curso: { codigoCurso: "asc" } }, { codigoSeccion: "asc" }],
      include: { curso: true, horarios: true },
    }),
    tx.docente.findMany({
      orderBy: { apellidos: "asc" },
      include: {
        disponibilidad: { where: { idPeriodo } },
        preferencias: { where: { idPeriodo }, select: { idCurso: true } },
      },
    }),
  ]);

  return {
    secciones: secciones.map((s): SeccionAsignacion => ({
      idSeccion: s.idSeccion,
      idCurso: s.idCurso,
      etiqueta: `${s.curso.codigoCurso} ${s.codigoSeccion}`,
      idDocente: s.idDocente,
      codigoCurso: s.curso.codigoCurso,
      nombreCurso: s.curso.nombreCurso,
      ciclo: s.curso.cicloNivel,
      vacantes: s.vacantesTotales,
      estado: s.estado,
      sesiones: s.horarios.map((h) => ({ dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion })),
    })),
    docentes: docentes.map((d): DocenteAsignacion => ({
      idDocente: d.idDocente,
      codigo: d.codigoDocente,
      nombre: `${d.apellidos}, ${d.nombres}`,
      contrato: d.tipoContrato,
      maxHoras: d.maxHorasLectivas,
      disponibilidad: d.disponibilidad.map((x) => ({ dia: x.diaSemana, inicio: x.horaInicio, fin: x.horaFin })),
      preferencias: d.preferencias.map((p) => p.idCurso),
    })),
  };
}

/** Serializa las operaciones de asignación del periodo (evita superar topes con asignaciones simultáneas). */
export async function bloquearPeriodo(tx: Prisma.TransactionClient, idPeriodo: number) {
  await tx.$queryRaw`SELECT id_periodo FROM periodo_academico WHERE id_periodo = ${idPeriodo} FOR UPDATE`;
}
