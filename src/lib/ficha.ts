import "server-only";
import { db } from "@/lib/db";

/**
 * CU-ACA-03: secciones activas (MATRICULADO o INCORPORADO) del estudiante en el periodo,
 * unidas con HORARIO_CLASE, AULA, SECCION, CURSO y DOCENTE.
 */
export async function fichaHoraria(idEstudiante: number, idPeriodo: number) {
  const matricula = await db.matricula.findUnique({
    where: { idEstudiante_idPeriodo: { idEstudiante, idPeriodo } },
    include: {
      detalles: {
        where: { estado: { in: ["MATRICULADO", "INCORPORADO"] } },
        include: {
          seccion: {
            include: {
              curso: true,
              docente: { select: { nombres: true, apellidos: true, correoInstitucional: true } },
              horarios: { include: { aula: true }, orderBy: [{ diaSemana: "asc" }, { horaInicio: "asc" }] },
            },
          },
        },
      },
    },
  });
  if (!matricula) return null;

  const cursos = matricula.detalles
    .map((d) => d.seccion)
    .sort((a, b) => a.curso.codigoCurso.localeCompare(b.curso.codigoCurso))
    .map((s, i) => ({
      color: i,
      idSeccion: s.idSeccion,
      codigo: s.curso.codigoCurso,
      nombre: s.curso.nombreCurso,
      creditos: s.curso.creditos,
      seccion: s.codigoSeccion,
      docente: s.docente ? `${s.docente.nombres} ${s.docente.apellidos}` : "Por asignar",
      sesiones: s.horarios.map((h) => ({
        dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion,
        pabellon: h.aula?.pabellon ?? null, aula: h.aula?.numeroAula ?? null,
      })),
    }));

  return {
    fecha: matricula.fechaRegistro,
    estado: matricula.estadoMatricula,
    creditos: cursos.reduce((c, x) => c + x.creditos, 0),
    cursos,
  };
}
