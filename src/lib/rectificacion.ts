// Núcleo transaccional de la rectificación (CU-ACA-02.1, 02.2 y 02.3).
// Sin cookies ni "server-only": lo usan las Server Actions y los scripts de prueba.
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { DiaSemana, TipoSesion } from "@/generated/prisma/enums";
import { cursosAptos, primerCruce } from "@/lib/matricula";
import { ReglaError } from "@/lib/regla";

type Tx = Prisma.TransactionClient;
const ACTIVOS = ["MATRICULADO", "INCORPORADO"] as const;

/** Precondiciones comunes: fase de rectificación abierta y matrícula del periodo, bloqueada para este alumno. */
async function contexto(tx: Tx, idEstudiante: number) {
  const periodo = await tx.periodoAcademico.findFirst({ where: { esActual: true } });
  if (!periodo) throw new ReglaError("No hay un periodo vigente.");
  if (periodo.fase !== "RECTIFICACION") {
    throw new ReglaError("CU-ACA-02 FA-1: el periodo de rectificación no está abierto.");
  }
  const matricula = await tx.matricula.findUnique({
    where: { idEstudiante_idPeriodo: { idEstudiante, idPeriodo: periodo.idPeriodo } },
  });
  if (!matricula) throw new ReglaError("No tienes matrícula en este periodo (CU-ACA-02, precondición 2).");
  // Serializa las operaciones del mismo alumno (evita, por ejemplo, dos retiros simultáneos).
  await tx.$queryRaw`SELECT id_matricula FROM matricula WHERE id_matricula = ${matricula.idMatricula} FOR UPDATE`;

  const activos = await tx.detalleMatricula.findMany({
    where: { idMatricula: matricula.idMatricula, estado: { in: [...ACTIVOS] } },
    include: { seccion: { include: { curso: true, horarios: true } } },
  });
  return { periodo, matricula, activos };
}

type SeccionConHorario = {
  codigoSeccion: string;
  curso: { codigoCurso: string };
  horarios: { diaSemana: DiaSemana; horaInicio: number; horaFin: number; tipoSesion: TipoSesion }[];
};

const conSesiones = (s: SeccionConHorario) => ({
  etiqueta: `${s.curso.codigoCurso} ${s.codigoSeccion}`,
  sesiones: s.horarios.map((h) => ({ dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion })),
});

/** Bloquea las secciones en orden de id y devuelve sus contadores actuales. */
async function bloquearSecciones(tx: Tx, ids: number[]) {
  const orden = [...new Set(ids)].sort((a, b) => a - b);
  return tx.$queryRaw<{ id_seccion: number; vacantes_totales: number; vacantes_ocupadas: number }[]>`
    SELECT id_seccion, vacantes_totales, vacantes_ocupadas FROM seccion
     WHERE id_seccion IN (${Prisma.join(orden)}) ORDER BY id_seccion FOR UPDATE`;
}

async function recalcularCreditos(tx: Tx, idMatricula: number) {
  const activos = await tx.detalleMatricula.findMany({
    where: { idMatricula, estado: { in: [...ACTIVOS] } },
    select: { seccion: { select: { curso: { select: { creditos: true } } } } },
  });
  const total = activos.reduce((c, d) => c + d.seccion.curso.creditos, 0);
  await tx.matricula.update({ where: { idMatricula }, data: { totalCreditos: total } });
  return total;
}

/** CU-ACA-02.1: traslado atómico a una sección paralela del mismo curso. */
export async function cambiarSeccion(
  db: PrismaClient,
  p: { idEstudiante: number; idDetalle: number; idSeccionDestino: number; idUsuario: number | null },
) {
  return db.$transaction(async (tx) => {
    const { matricula, activos } = await contexto(tx, p.idEstudiante);
    const origen = activos.find((d) => d.idDetalle === p.idDetalle);
    if (!origen) throw new ReglaError("Esa asignatura ya no está activa en tu matrícula. Recarga la página.");

    const destino = await tx.seccion.findUnique({ where: { idSeccion: p.idSeccionDestino }, include: { curso: true, horarios: true } });
    if (!destino || destino.idCurso !== origen.seccion.idCurso || destino.idSeccion === origen.idSeccion) {
      throw new ReglaError("Elige otra sección del mismo curso.");
    }
    if (destino.estado !== "HABILITADA" || destino.idPeriodo !== matricula.idPeriodo) {
      throw new ReglaError("La sección de destino no está habilitada (RN-02).");
    }

    const resto = activos.filter((d) => d.idDetalle !== origen.idDetalle).map((d) => conSesiones(d.seccion));
    const cruce = primerCruce([conSesiones(destino), ...resto]);
    if (cruce) throw new ReglaError(`CU-ACA-02.1 FA-2 · RN-04: ${cruce}.`);

    const filas = await bloquearSecciones(tx, [origen.idSeccion, destino.idSeccion]);
    const d = filas.find((f) => f.id_seccion === destino.idSeccion)!;
    if (d.vacantes_ocupadas >= d.vacantes_totales) {
      // FA-1: se cancela todo; la vacante de origen no se libera.
      throw new ReglaError(`CU-ACA-02.1 FA-1: ${destino.curso.codigoCurso} ${destino.codigoSeccion} no tiene vacantes. Conservas tu sección actual.`);
    }

    await tx.detalleMatricula.update({ where: { idDetalle: origen.idDetalle }, data: { estado: "CAMBIO_SECCION", fechaTransaccion: new Date() } });
    await tx.detalleMatricula.create({
      data: { idMatricula: matricula.idMatricula, idSeccion: destino.idSeccion, estado: "INCORPORADO", idSeccionOrigenPermuta: origen.idSeccion },
    });
    await tx.seccion.update({ where: { idSeccion: origen.idSeccion }, data: { vacantesOcupadas: { decrement: 1 } } });
    await tx.seccion.update({ where: { idSeccion: destino.idSeccion }, data: { vacantesOcupadas: { increment: 1 } } });

    const desde = `${origen.seccion.curso.codigoCurso} ${origen.seccion.codigoSeccion}`;
    const hacia = `${destino.curso.codigoCurso} ${destino.codigoSeccion}`;
    await tx.auditoria.create({
      data: { idUsuario: p.idUsuario, accion: "CAMBIO_SECCION", entidad: "matricula", idEntidad: matricula.idMatricula, detalle: { desde, hacia } },
    });
    return { desde, hacia };
  });
}

/** CU-ACA-02.2: retiro con baja lógica; la vacante vuelve de inmediato a la bolsa pública. */
export async function retirarAsignatura(
  db: PrismaClient,
  p: { idEstudiante: number; idDetalle: number; idUsuario: number | null },
) {
  return db.$transaction(async (tx) => {
    const { periodo, matricula, activos } = await contexto(tx, p.idEstudiante);
    const detalle = activos.find((d) => d.idDetalle === p.idDetalle);
    if (!detalle) throw new ReglaError("Esa asignatura ya no está activa en tu matrícula. Recarga la página.");

    const actuales = activos.reduce((c, d) => c + d.seccion.curso.creditos, 0);
    const restantes = actuales - detalle.seccion.curso.creditos;
    if (restantes < periodo.creditosMinimos) {
      throw new ReglaError(
        `CU-ACA-02.2 FA-1 · RN-06: quedarías con ${restantes} créditos y el mínimo para conservar la condición regular es ${periodo.creditosMinimos}.`,
      );
    }

    await bloquearSecciones(tx, [detalle.idSeccion]);
    await tx.detalleMatricula.update({ where: { idDetalle: detalle.idDetalle }, data: { estado: "RETIRADO", fechaTransaccion: new Date() } });
    await tx.seccion.update({ where: { idSeccion: detalle.idSeccion }, data: { vacantesOcupadas: { decrement: 1 } } });
    const total = await recalcularCreditos(tx, matricula.idMatricula);

    const etiqueta = `${detalle.seccion.curso.codigoCurso} ${detalle.seccion.codigoSeccion}`;
    await tx.auditoria.create({
      data: { idUsuario: p.idUsuario, accion: "RETIRO", entidad: "matricula", idEntidad: matricula.idMatricula, detalle: { seccion: etiqueta, creditos: total } },
    });
    return { etiqueta, creditos: total };
  });
}

/** CU-ACA-02.3: incorporación extemporánea con los filtros de la matrícula regular. */
export async function incorporarAsignatura(
  db: PrismaClient,
  p: { idEstudiante: number; idSeccion: number; idUsuario: number | null },
) {
  return db.$transaction(async (tx) => {
    const { periodo, matricula, activos } = await contexto(tx, p.idEstudiante);
    const seccion = await tx.seccion.findUnique({ where: { idSeccion: p.idSeccion }, include: { curso: true, horarios: true } });
    if (!seccion || seccion.idPeriodo !== matricula.idPeriodo || seccion.estado !== "HABILITADA") {
      throw new ReglaError("La sección no está habilitada (RN-02).");
    }
    if (activos.some((d) => d.seccion.idCurso === seccion.idCurso)) {
      throw new ReglaError("Ya llevas ese curso; para cambiar de sección usa «Cambiar sección».");
    }
    const aptos = new Set((await cursosAptos(tx, p.idEstudiante)).map((c) => c.idCurso));
    if (!aptos.has(seccion.idCurso)) throw new ReglaError(`RN-01: no cumples los prerrequisitos de ${seccion.curso.codigoCurso}.`);

    const cruce = primerCruce([conSesiones(seccion), ...activos.map((d) => conSesiones(d.seccion))]);
    if (cruce) throw new ReglaError(`CU-ACA-02.3 FA-2 · RN-04: ${cruce}.`);

    const creditos = activos.reduce((c, d) => c + d.seccion.curso.creditos, 0) + seccion.curso.creditos;
    if (creditos > periodo.creditosMaximos) {
      throw new ReglaError(`CU-ACA-02.3 FA-2 · RN-06: llegarías a ${creditos} créditos y el máximo es ${periodo.creditosMaximos}.`);
    }

    const [fila] = await bloquearSecciones(tx, [seccion.idSeccion]);
    if (fila.vacantes_ocupadas >= fila.vacantes_totales) {
      throw new ReglaError(`CU-ACA-02.3 FA-1: ${seccion.curso.codigoCurso} ${seccion.codigoSeccion} ya no tiene vacantes.`);
    }

    await tx.detalleMatricula.create({ data: { idMatricula: matricula.idMatricula, idSeccion: seccion.idSeccion, estado: "INCORPORADO" } });
    await tx.seccion.update({ where: { idSeccion: seccion.idSeccion }, data: { vacantesOcupadas: { increment: 1 } } });
    const total = await recalcularCreditos(tx, matricula.idMatricula);

    const etiqueta = `${seccion.curso.codigoCurso} ${seccion.codigoSeccion}`;
    await tx.auditoria.create({
      data: { idUsuario: p.idUsuario, accion: "INCORPORACION", entidad: "matricula", idEntidad: matricula.idMatricula, detalle: { seccion: etiqueta, creditos: total } },
    });
    return { etiqueta, creditos: total };
  });
}
