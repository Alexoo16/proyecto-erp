/**
 * Prueba de concurrencia de la matrícula (RN-05, RNF-02).
 *
 *   npm run demo:concurrencia                 # SIS101 G1, 50 solicitudes
 *   npm run demo:concurrencia -- SIS102 G2 80
 *
 * Deja la sección elegida con una sola vacante libre y lanza N matrículas simultáneas de
 * estudiantes distintos contra ella. Resultado esperado: exactamente una se confirma y las
 * demás reciben CU-ACA-01 FA-2; vacantes_ocupadas nunca supera vacantes_totales.
 * Al terminar restaura la base de datos al estado anterior (vacantes, fase y matrículas de prueba).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { matricular } from "../src/lib/matricula";

const [codigoCurso = "SIS101", codigoSeccion = "G1", n = "50"] = process.argv.slice(2);
const SOLICITUDES = Number(n);

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 25 }),
});

async function main() {
  const periodo = await db.periodoAcademico.findFirstOrThrow({ where: { esActual: true } });
  const seccion = await db.seccion.findFirst({
    where: { idPeriodo: periodo.idPeriodo, codigoSeccion, curso: { codigoCurso }, estado: "HABILITADA" },
    include: { curso: true },
  });
  if (!seccion) throw new Error(`No hay una sección habilitada ${codigoCurso} ${codigoSeccion} en ${periodo.codigo}. Completa la programación de aulas (Sprint 3) primero.`);

  // Estudiantes aptos para el curso y sin matrícula en el periodo.
  const candidatos = await db.$queryRaw<{ id_estudiante: number }[]>`
    SELECT e.id_estudiante FROM estudiante e
     WHERE NOT EXISTS (SELECT 1 FROM matricula m WHERE m.id_estudiante = e.id_estudiante AND m.id_periodo = ${periodo.idPeriodo})
       AND NOT EXISTS (SELECT 1 FROM historial_academico h WHERE h.id_estudiante = e.id_estudiante
                          AND h.id_curso = ${seccion.idCurso} AND h.estado_aprobacion = 'APROBADO')
       AND NOT EXISTS (SELECT 1 FROM prerrequisito p WHERE p.id_curso = ${seccion.idCurso}
                          AND NOT EXISTS (SELECT 1 FROM historial_academico h WHERE h.id_estudiante = e.id_estudiante
                                             AND h.id_curso = p.id_curso_requisito AND h.estado_aprobacion = 'APROBADO'))
     ORDER BY e.id_estudiante LIMIT ${SOLICITUDES}`;
  if (candidatos.length < 2) throw new Error("No hay suficientes estudiantes aptos sin matrícula para la prueba.");

  const original = { fase: periodo.fase, ocupadas: seccion.vacantesOcupadas };
  const ultimaAuditoria = (await db.auditoria.aggregate({ _max: { idAuditoria: true } }))._max.idAuditoria ?? 0;
  const creadas: number[] = [];

  console.log(`\nSección ${codigoCurso} ${codigoSeccion} · vacantes ${seccion.vacantesTotales} · dejamos 1 libre`);
  console.log(`Lanzando ${candidatos.length} matrículas simultáneas…\n`);

  try {
    await db.periodoAcademico.update({ where: { idPeriodo: periodo.idPeriodo }, data: { fase: "MATRICULA" } });
    await db.seccion.update({ where: { idSeccion: seccion.idSeccion }, data: { vacantesOcupadas: seccion.vacantesTotales - 1 } });

    const inicio = Date.now();
    const resultados = await Promise.allSettled(
      candidatos.map((c) => matricular(db, { idEstudiante: c.id_estudiante, idSecciones: [seccion.idSeccion], idUsuario: null })),
    );
    const ms = Date.now() - inicio;

    const exitos = resultados.filter((r) => r.status === "fulfilled");
    const rechazos = resultados.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    for (const r of exitos) creadas.push((r as PromiseFulfilledResult<{ idMatricula: number }>).value.idMatricula);

    const motivos = new Map<string, number>();
    for (const r of rechazos) {
      const m = String(r.reason?.message ?? r.reason).replace(/ de .* mientras/, " mientras");
      motivos.set(m, (motivos.get(m) ?? 0) + 1);
    }
    const final = await db.seccion.findUniqueOrThrow({ where: { idSeccion: seccion.idSeccion } });

    console.log(`  Confirmadas : ${exitos.length}`);
    console.log(`  Rechazadas  : ${rechazos.length}`);
    for (const [m, k] of motivos) console.log(`     ${k} × ${m}`);
    console.log(`  Vacantes    : ${final.vacantesOcupadas} ocupadas de ${final.vacantesTotales}`);
    console.log(`  Tiempo      : ${ms} ms\n`);

    const ok = exitos.length === 1 && final.vacantesOcupadas === final.vacantesTotales;
    console.log(ok ? "✔ Sin sobrecupo: una sola matrícula tomó la última vacante." : "✘ Resultado inesperado.");
    process.exitCode = ok ? 0 : 1;
  } finally {
    // Restaurar el estado previo a la prueba.
    if (creadas.length) await db.matricula.deleteMany({ where: { idMatricula: { in: creadas } } });
    await db.auditoria.deleteMany({ where: { idAuditoria: { gt: ultimaAuditoria }, accion: "MATRICULAR", idUsuario: null } });
    await db.seccion.update({ where: { idSeccion: seccion.idSeccion }, data: { vacantesOcupadas: original.ocupadas } });
    await db.periodoAcademico.update({ where: { idPeriodo: periodo.idPeriodo }, data: { fase: original.fase } });
    console.log("Base de datos restaurada.\n");
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
