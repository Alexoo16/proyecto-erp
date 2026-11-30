import type { Prisma } from "@/generated/prisma/client";
import type { AulaEval, SesionEval } from "@/lib/aulas";

export const nombreAula = (a: { pabellon: string; numeroAula: string }) => `${a.pabellon} · ${a.numeroAula}`;

/** Sesiones del periodo (con su aula, si tiene) y el inventario de ambientes. */
export async function cargarProgramacion(tx: Prisma.TransactionClient, idPeriodo: number) {
  const [secciones, aulas] = await Promise.all([
    tx.seccion.findMany({
      where: { idPeriodo, estado: { in: ["ASIGNADA", "HABILITADA"] } },
      orderBy: [{ curso: { cicloNivel: "asc" } }, { curso: { codigoCurso: "asc" } }, { codigoSeccion: "asc" }],
      include: {
        curso: { select: { codigoCurso: true, nombreCurso: true, cicloNivel: true } },
        docente: { select: { nombres: true, apellidos: true } },
        horarios: { orderBy: [{ diaSemana: "asc" }, { horaInicio: "asc" }] },
      },
    }),
    tx.aula.findMany({ orderBy: [{ pabellon: "asc" }, { numeroAula: "asc" }] }),
  ]);

  const sesiones: SesionEval[] = secciones.flatMap((s) =>
    s.horarios.map((h) => ({
      idHorario: h.idHorario, idSeccion: s.idSeccion, etiqueta: `${s.curso.codigoCurso} ${s.codigoSeccion}`,
      nombreCurso: s.curso.nombreCurso,
      vacantes: s.vacantesTotales, idAula: h.idAula,
      dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion,
    })),
  );
  const ambientes: AulaEval[] = aulas.map((a) => ({
    idAula: a.idAula, nombre: nombreAula(a), aforo: a.aforoMaximo, tipo: a.tipoAmbiente, estado: a.estadoOperativo,
  }));
  return { secciones, sesiones, ambientes };
}

/**
 * CU-INF-02 paso 7: una sección con todas sus sesiones en aula pasa a HABILITADA;
 * si pierde un aula vuelve a ASIGNADA. El trigger de la base de datos valida RN-02.
 */
export async function sincronizarEstados(tx: Prisma.TransactionClient, idSecciones: number[]) {
  if (idSecciones.length === 0) return;
  const secciones = await tx.seccion.findMany({
    where: { idSeccion: { in: idSecciones } },
    select: { idSeccion: true, estado: true, horarios: { select: { idAula: true } } },
  });
  for (const s of secciones) {
    const completa = s.horarios.length > 0 && s.horarios.every((h) => h.idAula != null);
    if (completa && s.estado === "ASIGNADA") {
      await tx.seccion.update({ where: { idSeccion: s.idSeccion }, data: { estado: "HABILITADA" } });
    } else if (!completa && s.estado === "HABILITADA") {
      await tx.seccion.update({ where: { idSeccion: s.idSeccion }, data: { estado: "ASIGNADA" } });
    }
  }
}
