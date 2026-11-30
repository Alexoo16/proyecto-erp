/**
 * Datos de prueba del ERP Académico FISI.
 *
 * Genera un escenario coherente con el MER: plan de estudios con prerrequisitos,
 * aulas, docentes, cinco cohortes de estudiantes con historial académico simulado
 * (cuatro periodos cerrados) y el periodo 2027-I en fase de planificación.
 *
 * Es determinista (semilla fija) e idempotente: vacía las tablas antes de cargar.
 *
 * Cuentas de demostración (contraseña para todas: DEMO_PASSWORD, abajo):
 *   admin@unmsm.edu.pe         Administrador del Sistema
 *   escuela@unmsm.edu.pe       Director de Escuela
 *   departamento@unmsm.edu.pe  Director de Departamento
 *   docente@unmsm.edu.pe       Docente (primer docente del padrón)
 *   estudiante@unmsm.edu.pe    Estudiante (cohorte 2025-I, va a 5.º ciclo)
 * Además, cada docente y estudiante del padrón puede entrar con su correo.
 */
import "dotenv/config";
import { fakerES as faker } from "@faker-js/faker";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import {
  PrismaClient,
  type CondicionAcademica,
  type EstadoAprobacion,
  type Rol,
  type TipoContrato,
} from "../src/generated/prisma/client";

export const DEMO_PASSWORD = "fisi2027";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

faker.seed(2027);

// ───────────────────────────── Plan de estudios ─────────────────────────────
// [código, nombre, créditos, ciclo, horas teoría, horas laboratorio, prerrequisitos, electivo?]
type CursoDef = [string, string, number, number, number, number, string[], boolean?];

const CURSOS: CursoDef[] = [
  ["SIS101", "Introducción a la Ingeniería de Sistemas", 3, 1, 2, 2, []],
  ["SIS102", "Fundamentos de Programación", 4, 1, 2, 2, []],
  ["SIS103", "Matemática Básica", 4, 1, 4, 0, []],
  ["SIS104", "Cálculo I", 4, 1, 4, 0, []],
  ["SIS105", "Comunicación y Redacción", 3, 1, 3, 0, []],
  ["SIS106", "Desarrollo Personal y Liderazgo", 2, 1, 2, 0, []],

  ["SIS201", "Programación Orientada a Objetos", 4, 2, 2, 2, ["SIS102"]],
  ["SIS202", "Cálculo II", 4, 2, 4, 0, ["SIS104"]],
  ["SIS203", "Álgebra Lineal", 4, 2, 4, 0, ["SIS103"]],
  ["SIS204", "Física I", 4, 2, 2, 2, ["SIS104"]],
  ["SIS205", "Matemática Discreta", 3, 2, 3, 0, ["SIS103"]],
  ["SIS206", "Teoría General de Sistemas", 3, 2, 3, 0, ["SIS101"]],

  ["SIS301", "Estructuras de Datos", 4, 3, 2, 2, ["SIS201"]],
  ["SIS302", "Estadística y Probabilidades", 4, 3, 4, 0, ["SIS202"]],
  ["SIS303", "Física II", 4, 3, 2, 2, ["SIS204"]],
  ["SIS304", "Base de Datos I", 4, 3, 2, 2, ["SIS201", "SIS205"]],
  ["SIS305", "Sistemas Digitales", 3, 3, 2, 2, ["SIS205"]],
  ["SIS306", "Ecuaciones Diferenciales", 3, 3, 3, 0, ["SIS202"]],

  ["SIS401", "Algorítmica y Complejidad", 4, 4, 2, 2, ["SIS301"]],
  ["SIS402", "Base de Datos II", 4, 4, 2, 2, ["SIS304"]],
  ["SIS403", "Arquitectura de Computadoras", 3, 4, 2, 2, ["SIS305"]],
  ["SIS404", "Investigación de Operaciones", 4, 4, 4, 0, ["SIS203", "SIS302"]],
  ["SIS405", "Análisis de Sistemas", 3, 4, 3, 0, ["SIS206", "SIS304"]],
  ["SIS406", "Métodos Numéricos", 3, 4, 2, 2, ["SIS306"]],

  ["SIS501", "Ingeniería de Software I", 4, 5, 2, 2, ["SIS405"]],
  ["SIS502", "Sistemas Operativos", 4, 5, 2, 2, ["SIS403", "SIS301"]],
  ["SIS503", "Redes de Computadoras", 4, 5, 2, 2, ["SIS403"]],
  ["SIS504", "Diseño de Sistemas de Información", 3, 5, 3, 0, ["SIS405", "SIS402"]],
  ["SIS505", "Simulación de Sistemas", 3, 5, 2, 2, ["SIS404"]],
  ["SIS506", "Gestión de Proyectos de TI", 3, 5, 3, 0, ["SIS405"]],

  ["SIS601", "Ingeniería de Software II", 4, 6, 2, 2, ["SIS501"]],
  ["SIS602", "Planificación de Recursos Empresariales", 3, 6, 3, 0, ["SIS504"]],
  ["SIS603", "Seguridad de la Información", 3, 6, 2, 2, ["SIS503"]],
  ["SIS604", "Inteligencia Artificial", 4, 6, 2, 2, ["SIS401", "SIS302"]],
  ["SIS605", "Sistemas Distribuidos", 3, 6, 2, 2, ["SIS502", "SIS503"]],
  ["SIS606", "Desarrollo de Aplicaciones Web", 3, 6, 2, 2, ["SIS402"], true],
];

// Periodos cerrados con historial, en orden cronológico, y el periodo vigente.
const PERIODOS_CERRADOS = [
  { codigo: "2025-I", inicio: "2025-04-07", fin: "2025-08-01" },
  { codigo: "2025-II", inicio: "2025-08-25", fin: "2025-12-19" },
  { codigo: "2026-I", inicio: "2026-04-06", fin: "2026-07-31" },
  { codigo: "2026-II", inicio: "2026-08-24", fin: "2026-12-18" },
];
const PERIODO_ACTUAL = { codigo: "2027-I", inicio: "2027-04-05", fin: "2027-07-30" };

// Cohortes: periodo de ingreso → cantidad de estudiantes.
const COHORTES: { ingreso: string; cantidad: number }[] = [
  { ingreso: "2025-I", cantidad: 40 },
  { ingreso: "2025-II", cantidad: 40 },
  { ingreso: "2026-I", cantidad: 40 },
  { ingreso: "2026-II", cantidad: 40 },
  { ingreso: "2027-I", cantidad: 45 },
];

const NOTA_APROBATORIA = 11;
const CREDITOS_MAXIMOS = 22;

// ───────────────────────────── Infraestructura ─────────────────────────────
const AULAS = [
  ...["101", "102", "103", "104", "105", "106"].map((n, i) => ({
    pabellon: "Antiguo", numeroAula: `Aula ${n}`, aforoMaximo: [45, 40, 40, 45, 50, 40][i],
    tipoAmbiente: "TEORIA" as const, equipamiento: "Proyector, pizarra acrílica",
  })),
  ...["201", "202", "203", "204", "205", "206"].map((n, i) => ({
    pabellon: "Nuevo", numeroAula: `Aula ${n}`, aforoMaximo: [40, 45, 50, 40, 45, 60][i],
    tipoAmbiente: "TEORIA" as const, equipamiento: "Proyector, pizarra interactiva",
  })),
  { pabellon: "Nuevo", numeroAula: "Lab Software 1", aforoMaximo: 40, tipoAmbiente: "LABORATORIO" as const, equipamiento: "40 PC, IDEs, Docker" },
  { pabellon: "Nuevo", numeroAula: "Lab Software 2", aforoMaximo: 40, tipoAmbiente: "LABORATORIO" as const, equipamiento: "40 PC, IDEs, Docker" },
  { pabellon: "Nuevo", numeroAula: "Lab Software 3", aforoMaximo: 36, tipoAmbiente: "LABORATORIO" as const, equipamiento: "36 PC, IDEs" },
  { pabellon: "Antiguo", numeroAula: "Lab Base de Datos", aforoMaximo: 38, tipoAmbiente: "LABORATORIO" as const, equipamiento: "38 PC, PostgreSQL, Oracle" },
  { pabellon: "Antiguo", numeroAula: "Lab Redes", aforoMaximo: 25, tipoAmbiente: "LABORATORIO" as const, equipamiento: "Routers, switches, racks" },
  { pabellon: "Antiguo", numeroAula: "Lab Física", aforoMaximo: 36, tipoAmbiente: "LABORATORIO" as const, equipamiento: "Kits de física experimental" },
  { pabellon: "Antiguo", numeroAula: "Lab Hardware", aforoMaximo: 30, tipoAmbiente: "LABORATORIO" as const, equipamiento: "Osciloscopios, FPGA", estadoOperativo: "MANTENIMIENTO" as const },
  { pabellon: "Central", numeroAula: "Aula Magna", aforoMaximo: 120, tipoAmbiente: "TEORIA" as const, equipamiento: "Auditorio con sonido" },
];

const HORAS_POR_CONTRATO: Record<TipoContrato, number> = {
  NOMBRADO_TC: 20,
  DE: 16,
  CONTRATADO_TP: 10,
};

// ───────────────────────────── Utilidades ─────────────────────────────
function correoDe(nombres: string, apellidos: string, usados: Set<string>) {
  const base = `${nombres.split(" ")[0]}.${apellidos.split(" ")[0]}`
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z.]/g, "").toLowerCase();
  let correo = `${base}@unmsm.edu.pe`;
  let i = 2;
  while (usados.has(correo)) correo = `${base}${i++}@unmsm.edu.pe`;
  usados.add(correo);
  return correo;
}

/** Nota simulada: los cursos de ciencias básicas se desaprueban un poco más. */
function simularNota(ciclo: number, codigo: string): number {
  const dificil = ["SIS104", "SIS202", "SIS203", "SIS204", "SIS303", "SIS306", "SIS401"].includes(codigo);
  const probAprobar = dificil ? 0.75 : ciclo <= 2 ? 0.85 : 0.9;
  return faker.datatype.boolean(probAprobar)
    ? faker.number.int({ min: 11, max: 19 })
    : faker.number.int({ min: 4, max: 10 });
}

async function main() {
  console.log("Vaciando tablas…");
  await db.$executeRawUnsafe(`
    TRUNCATE auditoria, usuario, detalle_matricula, matricula, historial_academico,
             horario_clase, seccion, preferencia_docente, disponibilidad_docente,
             estudiante, docente, aula, prerrequisito, curso, periodo_academico, plan_estudio
    RESTART IDENTITY CASCADE`);

  // Plan y cursos
  const plan = await db.planEstudio.create({
    data: { codigoPlan: "PLAN-2018", anioVigencia: 2018, estado: "ACTIVO" },
  });
  const cursoId = new Map<string, number>();
  for (const [codigo, nombre, creditos, ciclo, ht, hl, , electivo] of CURSOS) {
    const c = await db.curso.create({
      data: {
        idPlan: plan.idPlan, codigoCurso: codigo, nombreCurso: nombre, creditos,
        cicloNivel: ciclo, horasTeoria: ht, horasLab: hl,
        tipoCurso: electivo ? "ELECTIVO" : "OBLIGATORIO",
      },
    });
    cursoId.set(codigo, c.idCurso);
  }
  await db.prerrequisito.createMany({
    data: CURSOS.flatMap(([codigo, , , , , , reqs]) =>
      reqs.map((r) => ({ idCurso: cursoId.get(codigo)!, idCursoRequisito: cursoId.get(r)! })),
    ),
  });
  console.log(`Plan ${plan.codigoPlan}: ${CURSOS.length} cursos`);

  // Periodos
  const periodoId = new Map<string, number>();
  for (const p of PERIODOS_CERRADOS) {
    const r = await db.periodoAcademico.create({
      data: { codigo: p.codigo, fase: "CERRADO", fechaInicio: new Date(p.inicio), fechaFin: new Date(p.fin) },
    });
    periodoId.set(p.codigo, r.idPeriodo);
  }
  const actual = await db.periodoAcademico.create({
    data: {
      codigo: PERIODO_ACTUAL.codigo, fase: "PLANIFICACION", esActual: true,
      fechaInicio: new Date(PERIODO_ACTUAL.inicio), fechaFin: new Date(PERIODO_ACTUAL.fin),
    },
  });

  // Aulas
  await db.aula.createMany({ data: AULAS });
  console.log(`${AULAS.length} aulas y laboratorios`);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const correos = new Set<string>();

  // Docentes
  const contratos: TipoContrato[] = [
    ...Array(8).fill("NOMBRADO_TC"), ...Array(5).fill("DE"), ...Array(7).fill("CONTRATADO_TP"),
  ];
  const docentes = [];
  for (let i = 0; i < contratos.length; i++) {
    const nombres = faker.person.firstName();
    const apellidos = `${faker.person.lastName()} ${faker.person.lastName()}`;
    const correo = i === 0 ? "docente@unmsm.edu.pe" : correoDe(nombres, apellidos, correos);
    const d = await db.docente.create({
      data: {
        codigoDocente: `D${String(1001 + i)}`, nombres, apellidos, correoInstitucional: correo,
        tipoContrato: contratos[i], maxHorasLectivas: HORAS_POR_CONTRATO[contratos[i]],
      },
    });
    docentes.push(d);
  }
  console.log(`${docentes.length} docentes`);

  // Disponibilidad y preferencias ya declaradas para 2027-I (CU-DOC-01), salvo la del
  // docente de demostración (D1001), que la declara en vivo durante la sustentación.
  const DIAS_SEMANA = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"] as const;
  const franja = (dia: (typeof DIAS_SEMANA)[number], desde: number, hasta: number) =>
    ({ idPeriodo: actual.idPeriodo, diaSemana: dia, horaInicio: desde * 60, horaFin: hasta * 60 });
  const disponibilidad = [];
  const preferencias: { idDocente: number; idCurso: number; idPeriodo: number }[] = [];
  const idsCursos = [...cursoId.values()];
  for (const [k, d] of docentes.entries()) {
    if (k === 0) continue;
    const tardes = faker.helpers.arrayElements([...DIAS_SEMANA], 3);
    const franjas =
      d.tipoContrato === "NOMBRADO_TC"
        ? [...DIAS_SEMANA.slice(0, 5).map((dia) => franja(dia, 8, 14)), ...tardes.slice(0, 2).map((dia) => franja(dia, 14, 20))]
        : d.tipoContrato === "DE"
          ? [...DIAS_SEMANA.map((dia) => franja(dia, 14, 20)), franja("SABADO", 8, 14)]
          : [...DIAS_SEMANA.map((dia) => franja(dia, 18, 22)), ...tardes.slice(0, 2).map((dia) => franja(dia, 14, 18))];
    // Funde franjas contiguas del mismo día (p. ej. 14–18 y 18–22).
    const porDia = new Map<string, { horaInicio: number; horaFin: number }[]>();
    for (const f of franjas) porDia.set(f.diaSemana, [...(porDia.get(f.diaSemana) ?? []), f]);
    for (const [dia, lista] of porDia) {
      lista.sort((a, b) => a.horaInicio - b.horaInicio);
      const fundidas: { horaInicio: number; horaFin: number }[] = [];
      for (const f of lista) {
        const ult = fundidas.at(-1);
        if (ult && f.horaInicio <= ult.horaFin) ult.horaFin = Math.max(ult.horaFin, f.horaFin);
        else fundidas.push({ ...f });
      }
      for (const f of fundidas) {
        disponibilidad.push({ idDocente: d.idDocente, idPeriodo: actual.idPeriodo, diaSemana: dia as (typeof DIAS_SEMANA)[number], ...f });
      }
    }
    // Cada curso queda con al menos dos docentes afines.
    idsCursos.forEach((idCurso, i) => {
      if (i % 19 === k - 1 || (i + 7) % 19 === k - 1) {
        preferencias.push({ idDocente: d.idDocente, idCurso, idPeriodo: actual.idPeriodo });
      }
    });
  }
  await db.disponibilidadDocente.createMany({ data: disponibilidad });
  await db.preferenciaDocente.createMany({ data: preferencias });
  console.log(`${disponibilidad.length} franjas de disponibilidad, ${preferencias.length} preferencias`);

  // Estudiantes con historial simulado
  const reqs = new Map(CURSOS.map(([c, , , , , , r]) => [c, r]));
  const info = new Map(CURSOS.map(([c, , cr, ci]) => [c, { creditos: cr, ciclo: ci }]));
  const ordenPeriodos = PERIODOS_CERRADOS.map((p) => p.codigo);

  const historialRows: {
    idEstudiante: number; idCurso: number; idPeriodo: number;
    notaFinal: number; estadoAprobacion: EstadoAprobacion;
  }[] = [];
  let secuencia = 0;
  let primerEstudiante: number | null = null;

  for (const cohorte of COHORTES) {
    const anio = cohorte.ingreso.slice(2, 4);
    const periodosCursados = ordenPeriodos.slice(Math.max(0, ordenPeriodos.indexOf(cohorte.ingreso)));
    const esIngresante = !ordenPeriodos.includes(cohorte.ingreso);

    for (let k = 0; k < cohorte.cantidad; k++) {
      const nombres = faker.person.firstName();
      const apellidos = `${faker.person.lastName()} ${faker.person.lastName()}`;
      const primero: boolean = primerEstudiante === null;
      const correo: string = primero ? "estudiante@unmsm.edu.pe" : correoDe(nombres, apellidos, correos);

      const aprobados = new Set<string>();
      const notas: { codigo: string; periodo: string; nota: number }[] = [];
      let desaprobados = 0;

      if (!esIngresante) {
        periodosCursados.forEach((periodo, t) => {
          const cicloObjetivo = t + 1;
          // Repite primero lo desaprobado, luego avanza en su ciclo, hasta el tope de créditos.
          const candidatos = CURSOS
            .map(([c]) => c)
            .filter((c) => !aprobados.has(c) && info.get(c)!.ciclo <= cicloObjetivo)
            .filter((c) => reqs.get(c)!.every((r) => aprobados.has(r)))
            .sort((a, b) => info.get(a)!.ciclo - info.get(b)!.ciclo);
          let creditos = 0;
          for (const c of candidatos) {
            if (creditos + info.get(c)!.creditos > CREDITOS_MAXIMOS) continue;
            creditos += info.get(c)!.creditos;
            const nota = simularNota(info.get(c)!.ciclo, c);
            notas.push({ codigo: c, periodo, nota });
            if (nota >= NOTA_APROBATORIA) aprobados.add(c);
            else desaprobados++;
          }
        });
      }

      const sumaPond = notas.reduce((s, n) => s + n.nota * info.get(n.codigo)!.creditos, 0);
      const sumaCred = notas.reduce((s, n) => s + info.get(n.codigo)!.creditos, 0);
      const promedio = sumaCred ? Math.round((sumaPond / sumaCred) * 100) / 100 : 0;
      const condicion: CondicionAcademica =
        desaprobados === 0 ? "INVICTO" : desaprobados >= 3 ? "OBSERVADO" : "REGULAR";

      const e: { idEstudiante: number } = await db.estudiante.create({
        data: {
          idPlan: plan.idPlan,
          codigoEstudiante: `${anio}200${String(++secuencia).padStart(3, "0")}`,
          nombres, apellidos, correoInstitucional: correo,
          condicionAcademica: condicion, promedioPonderado: promedio,
        },
      });
      if (primero) primerEstudiante = e.idEstudiante;

      for (const n of notas) {
        historialRows.push({
          idEstudiante: e.idEstudiante, idCurso: cursoId.get(n.codigo)!,
          idPeriodo: periodoId.get(n.periodo)!, notaFinal: n.nota,
          estadoAprobacion: n.nota >= NOTA_APROBATORIA ? "APROBADO" : "DESAPROBADO",
        });
      }
    }
  }
  await db.historialAcademico.createMany({ data: historialRows });
  console.log(`${secuencia} estudiantes, ${historialRows.length} registros de historial`);

  // Usuarios: cuentas de gestión + una cuenta por docente y estudiante
  const gestion: { correo: string; nombre: string; rol: Rol }[] = [
    { correo: "admin@unmsm.edu.pe", nombre: "Administrador del Sistema", rol: "ADMINISTRADOR" },
    { correo: "escuela@unmsm.edu.pe", nombre: "Dirección de Escuela", rol: "DIRECTOR_ESCUELA" },
    { correo: "departamento@unmsm.edu.pe", nombre: "Dirección de Departamento", rol: "DIRECTOR_DEPARTAMENTO" },
  ];
  const estudiantes = await db.estudiante.findMany();
  await db.usuario.createMany({
    data: [
      ...gestion.map((g) => ({ ...g, passwordHash })),
      ...docentes.map((d) => ({
        correo: d.correoInstitucional, nombre: `${d.nombres} ${d.apellidos}`,
        rol: "DOCENTE" as const, idDocente: d.idDocente, passwordHash,
      })),
      ...estudiantes.map((e) => ({
        correo: e.correoInstitucional, nombre: `${e.nombres} ${e.apellidos}`,
        rol: "ESTUDIANTE" as const, idEstudiante: e.idEstudiante, passwordHash,
      })),
    ],
  });
  console.log(`${gestion.length + docentes.length + estudiantes.length} usuarios`);
  console.log(`Listo. Periodo vigente ${PERIODO_ACTUAL.codigo} en fase PLANIFICACION.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
