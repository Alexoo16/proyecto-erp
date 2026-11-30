import "server-only";
import { db } from "@/lib/db";
import { nombreAula } from "@/lib/programacion-datos";

/** CU-DOC-03: secciones del docente en el periodo, con horario, aula y número de matriculados activos. */
export async function cargaLectiva(idDocente: number, idPeriodo: number) {
  const secciones = await db.seccion.findMany({
    where: { idDocente, idPeriodo, estado: { not: "PROPUESTA" } },
    orderBy: [{ curso: { codigoCurso: "asc" } }, { codigoSeccion: "asc" }],
    include: {
      curso: true,
      horarios: { include: { aula: true }, orderBy: [{ diaSemana: "asc" }, { horaInicio: "asc" }] },
      _count: { select: { detalles: { where: { estado: { in: ["MATRICULADO", "INCORPORADO"] } } } } },
    },
  });
  return secciones.map((s, i) => ({
    color: i,
    idSeccion: s.idSeccion,
    etiqueta: `${s.curso.codigoCurso} ${s.codigoSeccion}`,
    nombreCurso: s.curso.nombreCurso,
    estado: s.estado,
    vacantes: s.vacantesTotales,
    matriculados: s._count.detalles,
    sesiones: s.horarios.map((h) => ({
      dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion,
      aula: h.aula ? nombreAula(h.aula) : null,
    })),
  }));
}

/** Padrón oficial en vivo: detalles activos de la sección. Devuelve null si la sección no es del docente. */
export async function padronSeccion(idSeccion: number, idDocente: number) {
  const seccion = await db.seccion.findFirst({
    where: { idSeccion, idDocente },
    include: { curso: true, periodo: true },
  });
  if (!seccion) return null;
  const detalles = await db.detalleMatricula.findMany({
    where: { idSeccion, estado: { in: ["MATRICULADO", "INCORPORADO"] } },
    include: { matricula: { include: { estudiante: true } } },
  });
  const alumnos = detalles
    .map((d) => ({
      codigo: d.matricula.estudiante.codigoEstudiante,
      apellidos: d.matricula.estudiante.apellidos,
      nombres: d.matricula.estudiante.nombres,
      correo: d.matricula.estudiante.correoInstitucional,
      via: d.estado === "INCORPORADO" ? "Rectificación" : "Matrícula regular",
    }))
    .sort((a, b) => a.apellidos.localeCompare(b.apellidos, "es"));
  return {
    etiqueta: `${seccion.curso.codigoCurso} ${seccion.codigoSeccion}`,
    nombreCurso: seccion.curso.nombreCurso,
    periodo: seccion.periodo.codigo,
    alumnos,
  };
}
