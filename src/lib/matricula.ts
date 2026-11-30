// Núcleo transaccional de la matrícula (CU-ACA-01). No depende de cookies ni de "server-only",
// así lo reutilizan la Server Action y la prueba de concurrencia (scripts/).
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { franjaTexto } from "@/lib/formato";
import { type Sesion, solapa } from "@/lib/horarios";
import { ReglaError } from "@/lib/regla";

type Cliente = Pick<PrismaClient, "$queryRaw"> | Prisma.TransactionClient;

/** RN-01: cursos que el estudiante puede llevar (no aprobados y con todos sus prerrequisitos aprobados). */
export async function cursosAptos(db: Cliente, idEstudiante: number): Promise<{ idCurso: number; repitente: boolean }[]> {
  return db.$queryRaw<{ idCurso: number; repitente: boolean }[]>`
    SELECT c.id_curso AS "idCurso",
           EXISTS (SELECT 1 FROM historial_academico h
                    WHERE h.id_estudiante = e.id_estudiante AND h.id_curso = c.id_curso
                      AND h.estado_aprobacion = 'DESAPROBADO') AS "repitente"
      FROM estudiante e
      JOIN curso c ON c.id_plan = e.id_plan
     WHERE e.id_estudiante = ${idEstudiante}
       AND NOT EXISTS (SELECT 1 FROM historial_academico h
                        WHERE h.id_estudiante = e.id_estudiante AND h.id_curso = c.id_curso
                          AND h.estado_aprobacion = 'APROBADO')
       AND NOT EXISTS (SELECT 1 FROM prerrequisito p
                        WHERE p.id_curso = c.id_curso
                          AND NOT EXISTS (SELECT 1 FROM historial_academico h
                                           WHERE h.id_estudiante = e.id_estudiante
                                             AND h.id_curso = p.id_curso_requisito
                                             AND h.estado_aprobacion = 'APROBADO'))`;
}

/** RN-04: primer par de sesiones que se cruzan entre secciones distintas, si existe. */
export function primerCruce<T extends { etiqueta: string; sesiones: Sesion[] }>(secciones: T[]): string | null {
  for (let i = 0; i < secciones.length; i++) {
    for (let j = i + 1; j < secciones.length; j++) {
      for (const a of secciones[i].sesiones) {
        const b = secciones[j].sesiones.find((x) => solapa(a, x));
        if (b) return `${secciones[i].etiqueta} (${franjaTexto(a)}) se cruza con ${secciones[j].etiqueta} (${franjaTexto(b)})`;
      }
    }
  }
  return null;
}

export type ResultadoMatricula = { idMatricula: number; creditos: number; secciones: string[] };

/**
 * CU-ACA-01 paso 7: registra la matrícula en una sola transacción.
 * Las vacantes se verifican después de bloquear las filas de SECCION (FOR UPDATE, en orden de id
 * para evitar interbloqueos), de modo que dos alumnos nunca toman la misma última vacante (RN-05).
 */
export async function matricular(
  db: PrismaClient,
  p: { idEstudiante: number; idSecciones: number[]; idUsuario: number | null },
): Promise<ResultadoMatricula> {
  const ids = [...new Set(p.idSecciones)].sort((a, b) => a - b);
  if (ids.length === 0) throw new ReglaError("Selecciona al menos una sección.");

  return db.$transaction(async (tx) => {
    const periodo = await tx.periodoAcademico.findFirst({ where: { esActual: true } });
    if (!periodo) throw new ReglaError("No hay un periodo vigente.");
    if (periodo.fase !== "MATRICULA") throw new ReglaError("La matrícula regular no está abierta (CU-ACA-01, precondición 1).");

    const previa = await tx.matricula.findUnique({
      where: { idEstudiante_idPeriodo: { idEstudiante: p.idEstudiante, idPeriodo: periodo.idPeriodo } },
    });
    if (previa) throw new ReglaError("Ya tienes una matrícula registrada en este periodo. Usa la rectificación para hacer cambios.");

    const secciones = await tx.seccion.findMany({
      where: { idSeccion: { in: ids } },
      include: { curso: true, horarios: true },
    });
    if (secciones.length !== ids.length) throw new ReglaError("Alguna sección ya no existe. Recarga la página.");

    const etiquetadas = secciones.map((s) => ({
      ...s,
      etiqueta: `${s.curso.codigoCurso} ${s.codigoSeccion}`,
      sesiones: s.horarios.map((h) => ({ dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion })),
    }));

    for (const s of etiquetadas) {
      if (s.idPeriodo !== periodo.idPeriodo || s.estado !== "HABILITADA") {
        throw new ReglaError(`${s.etiqueta} no está habilitada para matrícula (RN-02).`);
      }
    }
    const cursos = new Set(etiquetadas.map((s) => s.idCurso));
    if (cursos.size !== etiquetadas.length) throw new ReglaError("Solo puedes elegir una sección por curso.");

    const aptos = new Set((await cursosAptos(tx, p.idEstudiante)).map((c) => c.idCurso));
    const noAptos = etiquetadas.filter((s) => !aptos.has(s.idCurso));
    if (noAptos.length) {
      throw new ReglaError(`RN-01: no cumples los prerrequisitos de ${noAptos.map((s) => s.curso.codigoCurso).join(", ")}.`);
    }

    const cruce = primerCruce(etiquetadas);
    if (cruce) throw new ReglaError(`RN-04: ${cruce}.`);

    const creditos = etiquetadas.reduce((c, s) => c + s.curso.creditos, 0);
    if (creditos > periodo.creditosMaximos) {
      throw new ReglaError(`RN-06: ${creditos} créditos superan el máximo de ${periodo.creditosMaximos} (CU-ACA-01 FA-3).`);
    }

    // Bloqueo pesimista de las secciones elegidas (cap. 8.4 del informe).
    const filas = await tx.$queryRaw<{ id_seccion: number; vacantes_totales: number; vacantes_ocupadas: number }[]>`
      SELECT id_seccion, vacantes_totales, vacantes_ocupadas
        FROM seccion WHERE id_seccion IN (${Prisma.join(ids)})
       ORDER BY id_seccion
         FOR UPDATE`;
    const agotadas = filas.filter((f) => f.vacantes_ocupadas >= f.vacantes_totales);
    if (agotadas.length) {
      const nombres = agotadas.map((f) => etiquetadas.find((s) => s.idSeccion === f.id_seccion)!.etiqueta);
      throw new ReglaError(`CU-ACA-01 FA-2: se agotaron las vacantes de ${nombres.join(", ")} mientras confirmabas. Elige otra sección.`);
    }

    const matricula = await tx.matricula.create({
      data: {
        idEstudiante: p.idEstudiante, idPeriodo: periodo.idPeriodo,
        totalCreditos: creditos, estadoMatricula: "OFICIALIZADA",
      },
    });
    await tx.detalleMatricula.createMany({
      data: ids.map((idSeccion) => ({ idMatricula: matricula.idMatricula, idSeccion, estado: "MATRICULADO" as const })),
    });
    for (const idSeccion of ids) {
      await tx.seccion.update({ where: { idSeccion }, data: { vacantesOcupadas: { increment: 1 } } });
    }
    await tx.auditoria.create({
      data: {
        idUsuario: p.idUsuario, accion: "MATRICULAR", entidad: "matricula", idEntidad: matricula.idMatricula,
        detalle: { secciones: etiquetadas.map((s) => s.etiqueta), creditos },
      },
    });

    return { idMatricula: matricula.idMatricula, creditos, secciones: etiquetadas.map((s) => s.etiqueta) };
  });
}
