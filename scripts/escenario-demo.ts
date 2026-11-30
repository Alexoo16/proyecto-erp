/**
 * Prepara la base de datos para la sustentación en la fase indicada.
 *
 *   npm run demo:escenario -- planificacion   # datos iniciales (solo el seed)
 *   npm run demo:escenario -- recoleccion     # oferta aprobada; el docente demo aún no declara
 *   npm run demo:escenario -- programacion    # docentes asignados a todas las secciones
 *   npm run demo:escenario -- matricula       # aulas asignadas; ~60 % de alumnos ya matriculados
 *   npm run demo:escenario -- rectificacion   # ~90 % matriculados, incluida la estudiante demo
 *
 * Siempre parte de cero (vuelve a ejecutar el seed) y avanza con la MISMA lógica que la
 * aplicación: proyección de demanda, propuesta de franjas, asignación docente y de aulas,
 * y matrícula transaccional. Cada paso queda en la auditoría a nombre del rol que lo haría.
 */
import "dotenv/config";
import { execSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { type FasePeriodo, PrismaClient } from "../src/generated/prisma/client";
import { asignarPendientes } from "../src/lib/asignacion";
import { cargarAsignacion } from "../src/lib/asignacion-datos";
import { asignarAulasPendientes } from "../src/lib/aulas";
import { proyectarDemanda, seccionesSugeridas } from "../src/lib/demanda";
import { proponerFranjas, solapa, type Sesion } from "../src/lib/horarios";
import { cursosAptos, matricular } from "../src/lib/matricula";
import { cargarProgramacion, sincronizarEstados } from "../src/lib/programacion-datos";

const OBJETIVOS = ["planificacion", "recoleccion", "programacion", "matricula", "rectificacion"] as const;
type Objetivo = (typeof OBJETIVOS)[number];

const objetivo = (process.argv[2] ?? "").toLowerCase() as Objetivo;
if (!OBJETIVOS.includes(objetivo)) {
  console.error(`Uso: npm run demo:escenario -- <${OBJETIVOS.join(" | ")}>`);
  process.exit(1);
}
const hasta = (o: Objetivo) => OBJETIVOS.indexOf(objetivo) >= OBJETIVOS.indexOf(o);

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// Generador pseudoaleatorio determinista: el escenario sale igual en cada ensayo.
let semilla = 20270405;
const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

async function idUsuario(correo: string) {
  return (await db.usuario.findUniqueOrThrow({ where: { correo } })).idUsuario;
}

async function cambiarFase(idPeriodo: number, desde: FasePeriodo, hacia: FasePeriodo, quien: number) {
  await db.periodoAcademico.update({ where: { idPeriodo }, data: { fase: hacia } });
  await db.auditoria.create({
    data: { idUsuario: quien, accion: "AVANZAR_FASE", entidad: "periodo_academico", idEntidad: idPeriodo, detalle: { desde, hacia } },
  });
  console.log(`  → fase ${hacia}`);
}

async function main() {
  console.log("\n1. Datos iniciales (seed)…");
  execSync("npx prisma db seed", { stdio: "ignore" });
  const periodo = await db.periodoAcademico.findFirstOrThrow({ where: { esActual: true } });
  const plan = await db.planEstudio.findFirstOrThrow({ where: { estado: "ACTIVO" } });
  const escuela = await idUsuario("escuela@unmsm.edu.pe");
  const departamento = await idUsuario("departamento@unmsm.edu.pe");
  if (!hasta("recoleccion")) return resumen();

  console.log("2. Proyección de demanda y aprobación de la oferta…");
  const demanda = await proyectarDemanda(db, plan.idPlan);
  const secciones = demanda.flatMap((c) =>
    Array.from({ length: seccionesSugeridas(c.aptos, periodo.alumnosPorSeccion) }, (_, g) => ({
      clave: `${c.codigoCurso} G${g + 1}`, idCurso: c.idCurso, codigo: `G${g + 1}`,
      ciclo: c.cicloNivel, grupo: g + 1, horasTeoria: c.horasTeoria, horasLab: c.horasLab,
    })),
  );
  const aulas = await db.aula.groupBy({
    by: ["tipoAmbiente"], where: { estadoOperativo: "HABILITADO", aforoMaximo: { gte: periodo.alumnosPorSeccion } }, _count: { _all: true },
  });
  const capacidad = {
    TEORIA: aulas.find((a) => a.tipoAmbiente === "TEORIA")?._count._all ?? 0,
    LABORATORIO: aulas.find((a) => a.tipoAmbiente === "LABORATORIO")?._count._all ?? 0,
  };
  const franjas = proponerFranjas(secciones, capacidad);
  for (const s of secciones) {
    await db.seccion.create({
      data: {
        idCurso: s.idCurso, idPeriodo: periodo.idPeriodo, codigoSeccion: s.codigo, vacantesTotales: periodo.alumnosPorSeccion,
        horarios: { create: franjas.get(s.clave)!.map((f) => ({ diaSemana: f.dia, horaInicio: f.inicio, horaFin: f.fin, tipoSesion: f.tipo })) },
      },
    });
  }
  await db.auditoria.create({
    data: { idUsuario: escuela, accion: "APROBAR_OFERTA", entidad: "periodo_academico", idEntidad: periodo.idPeriodo, detalle: { secciones: secciones.length } },
  });
  console.log(`  ${secciones.length} secciones con franjas propuestas`);
  await cambiarFase(periodo.idPeriodo, "PLANIFICACION", "RECOLECCION_DISPONIBILIDAD", escuela);
  if (!hasta("programacion")) return resumen();

  console.log("3. Disponibilidad del docente demo y asignación de carga…");
  const docenteDemo = await db.docente.findUniqueOrThrow({ where: { correoInstitucional: "docente@unmsm.edu.pe" } });
  await db.disponibilidadDocente.createMany({
    data: (["LUNES", "MARTES", "MIERCOLES", "JUEVES"] as const).map((dia) => ({
      idDocente: docenteDemo.idDocente, idPeriodo: periodo.idPeriodo, diaSemana: dia, horaInicio: 8 * 60, horaFin: 13 * 60,
    })),
  });
  const afines = await db.curso.findMany({ where: { codigoCurso: { in: ["SIS102", "SIS201"] } } });
  await db.preferenciaDocente.createMany({
    data: afines.map((c) => ({ idDocente: docenteDemo.idDocente, idCurso: c.idCurso, idPeriodo: periodo.idPeriodo })),
  });
  const estadoAsig = await cargarAsignacion(db, periodo.idPeriodo);
  const asignaciones = asignarPendientes(estadoAsig.secciones, estadoAsig.docentes);
  for (const [idSeccion, idDocente] of asignaciones) {
    await db.seccion.update({ where: { idSeccion }, data: { idDocente, estado: "ASIGNADA" } });
  }
  await db.auditoria.create({
    data: { idUsuario: departamento, accion: "ASIGNACION_AUTOMATICA", entidad: "periodo_academico", idEntidad: periodo.idPeriodo, detalle: { asignadas: asignaciones.size } },
  });
  console.log(`  ${asignaciones.size} de ${estadoAsig.secciones.length} secciones con docente`);
  await cambiarFase(periodo.idPeriodo, "RECOLECCION_DISPONIBILIDAD", "PROGRAMACION", escuela);
  if (!hasta("matricula")) return resumen();

  console.log("4. Programación de aulas…");
  const prog = await cargarProgramacion(db, periodo.idPeriodo);
  const reservas = asignarAulasPendientes(prog.sesiones, prog.ambientes);
  for (const [idHorario, idAula] of reservas) await db.horarioClase.update({ where: { idHorario }, data: { idAula } });
  await db.$transaction((tx) => sincronizarEstados(tx, prog.secciones.map((s) => s.idSeccion)));
  await db.auditoria.create({
    data: { idUsuario: escuela, accion: "PROGRAMACION_AUTOMATICA", entidad: "periodo_academico", idEntidad: periodo.idPeriodo, detalle: { sesionesAsignadas: reservas.size } },
  });
  console.log(`  ${reservas.size} de ${prog.sesiones.length} sesiones con aula`);
  await cambiarFase(periodo.idPeriodo, "PROGRAMACION", "MATRICULA", escuela);

  console.log("5. Matrícula de estudiantes…");
  const estudiantes = await db.estudiante.findMany({ orderBy: { idEstudiante: "asc" }, include: { usuario: true } });
  const demo = estudiantes.find((e) => e.correoInstitucional === "estudiante@unmsm.edu.pe")!;
  const habilitadas = await db.seccion.findMany({
    where: { idPeriodo: periodo.idPeriodo, estado: "HABILITADA" },
    orderBy: { codigoSeccion: "asc" },
    include: { curso: true, horarios: true },
  });
  const libres = new Map(habilitadas.map((s) => [s.idSeccion, s.vacantesTotales - s.vacantesOcupadas]));
  const sesiones = (s: (typeof habilitadas)[number]): Sesion[] =>
    s.horarios.map((h) => ({ dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion }));

  /** Arma un horario sin cruces con cursos aptos, con secciones que aún tengan vacantes. */
  async function armar(idEstudiante: number, tope: number) {
    const aptos = await cursosAptos(db, idEstudiante);
    const orden = aptos
      .map((a) => ({ ...a, curso: habilitadas.find((s) => s.idCurso === a.idCurso)?.curso }))
      .filter((a) => a.curso)
      .sort((a, b) => Number(b.repitente) - Number(a.repitente) || a.curso!.cicloNivel - b.curso!.cicloNivel);
    const elegidas: (typeof habilitadas)[number][] = [];
    let creditos = 0;
    for (const a of orden) {
      if (creditos + a.curso!.creditos > tope) continue;
      const opciones = habilitadas
        .filter((s) => s.idCurso === a.idCurso && (libres.get(s.idSeccion) ?? 0) > 0)
        .filter((s) => !elegidas.some((e) => sesiones(e).some((x) => sesiones(s).some((y) => solapa(x, y)))));
      if (!opciones.length) continue;
      // La mayoría elige la primera sección (se llenan las G1); algunos buscan la más libre.
      const s = azar() < 0.7 ? opciones[0] : [...opciones].sort((x, y) => libres.get(y.idSeccion)! - libres.get(x.idSeccion)!)[0];
      elegidas.push(s);
      creditos += a.curso!.creditos;
    }
    return elegidas;
  }

  async function inscribir(e: (typeof estudiantes)[number], idSecciones: number[]) {
    if (!idSecciones.length) return false;
    try {
      await matricular(db, { idEstudiante: e.idEstudiante, idSecciones, idUsuario: e.usuario?.idUsuario ?? null });
      for (const id of idSecciones) libres.set(id, libres.get(id)! - 1);
      return true;
    } catch (err) {
      console.warn(`  ${e.codigoEstudiante}: ${(err as Error).message}`);
      return false;
    }
  }

  let matriculados = 0;
  if (hasta("rectificacion")) {
    // La estudiante demo primero, con el horario que se usa en el guion de la rectificación.
    const preferidas = ["SIS304 G1", "SIS305 G1", "SIS404 G2", "SIS406 G1"];
    const ids = habilitadas.filter((s) => preferidas.includes(`${s.curso.codigoCurso} ${s.codigoSeccion}`)).map((s) => s.idSeccion);
    if (await inscribir(demo, ids.length === preferidas.length ? ids : (await armar(demo.idEstudiante, 16)).map((s) => s.idSeccion))) matriculados++;
  }
  const proporcion = hasta("rectificacion") ? 0.9 : 0.6;
  for (const e of estudiantes) {
    if (e.idEstudiante === demo.idEstudiante || azar() > proporcion) continue;
    const tope = 14 + Math.floor(azar() * 9); // entre 14 y 22 créditos
    if (await inscribir(e, (await armar(e.idEstudiante, tope)).map((s) => s.idSeccion))) matriculados++;
  }
  console.log(`  ${matriculados} estudiantes matriculados`);
  if (hasta("rectificacion")) await cambiarFase(periodo.idPeriodo, "MATRICULA", "RECTIFICACION", escuela);
  return resumen();
}

async function resumen() {
  const p = await db.periodoAcademico.findFirstOrThrow({ where: { esActual: true } });
  const [secciones, habilitadas, matriculas, vacantes] = await Promise.all([
    db.seccion.count({ where: { idPeriodo: p.idPeriodo } }),
    db.seccion.count({ where: { idPeriodo: p.idPeriodo, estado: "HABILITADA" } }),
    db.matricula.count({ where: { idPeriodo: p.idPeriodo } }),
    db.seccion.aggregate({ where: { idPeriodo: p.idPeriodo }, _sum: { vacantesTotales: true, vacantesOcupadas: true } }),
  ]);
  const llenas = await db.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM seccion WHERE id_periodo = ${p.idPeriodo} AND vacantes_ocupadas >= vacantes_totales`;
  console.log(`\nListo: ${p.codigo} en fase ${p.fase}`);
  console.log(`  Secciones: ${secciones} (${habilitadas} habilitadas, ${llenas[0].n} sin vacantes)`);
  console.log(`  Matrículas: ${matriculas} · vacantes ocupadas ${vacantes._sum.vacantesOcupadas ?? 0} de ${vacantes._sum.vacantesTotales ?? 0}\n`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
