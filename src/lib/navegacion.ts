// Mapa de pantallas del ERP (tabla 9.1 / 11.5 del informe) y control de acceso por rol (RNF-05).
// Es la única fuente de verdad: el menú, el proxy y las páginas consultan esta tabla.
import type { Rol } from "@/generated/prisma/enums";

export const ROL_LABEL: Record<Rol, string> = {
  ESTUDIANTE: "Estudiante",
  DOCENTE: "Docente",
  DIRECTOR_DEPARTAMENTO: "Director de Departamento",
  DIRECTOR_ESCUELA: "Director de Escuela",
  ADMINISTRADOR: "Administrador del Sistema",
};

export const TODOS_LOS_ROLES: Rol[] = [
  "ESTUDIANTE", "DOCENTE", "DIRECTOR_DEPARTAMENTO", "DIRECTOR_ESCUELA", "ADMINISTRADOR",
];

export type Icono =
  | "inicio" | "matricula" | "rectificacion" | "horario" | "disponibilidad" | "carga"
  | "asignacion" | "demanda" | "programacion" | "cartelera" | "curricula" | "aulas"
  | "padron" | "periodo" | "auditoria";

export type Pantalla = {
  href: string;
  titulo: string;
  descripcion: string;
  codigo?: string; // P-xx del informe
  casosDeUso: string[];
  reglas: string[];
  roles: Rol[];
  icono: Icono;
};

export type Modulo = { id: string; titulo: string; pantallas: Pantalla[] };

export const MODULOS: Modulo[] = [
  {
    id: "academica",
    titulo: "Gestión Académica",
    pantallas: [
      {
        href: "/matricula", titulo: "Matrícula regular", codigo: "P-04",
        descripcion: "Inscripción con validación de prerrequisitos, cruces, créditos y vacantes en tiempo real.",
        casosDeUso: ["CU-ACA-01"], reglas: ["RN-01", "RN-04", "RN-05", "RN-06"],
        roles: ["ESTUDIANTE"], icono: "matricula",
      },
      {
        href: "/rectificacion", titulo: "Rectificación", codigo: "P-05",
        descripcion: "Cambio de sección, retiro e incorporación de asignaturas sin ventanilla.",
        casosDeUso: ["CU-ACA-02", "CU-ACA-02.1", "CU-ACA-02.2", "CU-ACA-02.3"],
        reglas: ["RN-04", "RN-05", "RN-06", "RN-07"],
        roles: ["ESTUDIANTE"], icono: "rectificacion",
      },
      {
        href: "/mi-horario", titulo: "Mi horario y aulas", codigo: "P-06",
        descripcion: "Ficha horaria semanal con curso, sección, docente, pabellón y aula.",
        casosDeUso: ["CU-ACA-03"], reglas: [],
        roles: ["ESTUDIANTE"], icono: "horario",
      },
    ],
  },
  {
    id: "docente",
    titulo: "Gestión Docente",
    pantallas: [
      {
        href: "/docente/disponibilidad", titulo: "Mi disponibilidad", codigo: "P-02",
        descripcion: "Declaración anticipada de franjas horarias y cursos de preferencia.",
        casosDeUso: ["CU-DOC-01"], reglas: [],
        roles: ["DOCENTE"], icono: "disponibilidad",
      },
      {
        href: "/docente/carga", titulo: "Mi carga lectiva", codigo: "P-07",
        descripcion: "Secciones asignadas, horario con aulas y padrón de matriculados en vivo.",
        casosDeUso: ["CU-DOC-03"], reglas: [],
        roles: ["DOCENTE"], icono: "carga",
      },
      {
        href: "/asignacion", titulo: "Asignación docente", codigo: "P-02",
        descripcion: "Vincular docentes a secciones respetando disponibilidad y techo contractual.",
        casosDeUso: ["CU-DOC-02"], reglas: ["RN-02"],
        roles: ["DIRECTOR_DEPARTAMENTO"], icono: "asignacion",
      },
    ],
  },
  {
    id: "infraestructura",
    titulo: "Infraestructura y Logística",
    pantallas: [
      {
        href: "/demanda", titulo: "Proyección de demanda", codigo: "P-01",
        descripcion: "Barrido curricular: alumnos aptos por curso y secciones sugeridas.",
        casosDeUso: ["CU-INF-01"], reglas: ["RN-01"],
        roles: ["DIRECTOR_ESCUELA"], icono: "demanda",
      },
      {
        href: "/programacion", titulo: "Programación de aulas", codigo: "P-03",
        descripcion: "Asignación espacio-temporal validando aforo y colisiones de aula.",
        casosDeUso: ["CU-INF-02"], reglas: ["RN-02", "RN-03", "RN-04"],
        roles: ["DIRECTOR_ESCUELA", "ADMINISTRADOR"], icono: "programacion",
      },
      {
        href: "/cartelera", titulo: "Cartelera digital", codigo: "P-06",
        descripcion: "Distribución de clases y aulas en tiempo real, sin listas impresas.",
        casosDeUso: ["CU-INF-03"], reglas: [],
        roles: TODOS_LOS_ROLES, icono: "cartelera",
      },
    ],
  },
  {
    id: "administracion",
    titulo: "Administración Base",
    pantallas: [
      {
        href: "/admin/curricula", titulo: "Plan y prerrequisitos", codigo: "P-08",
        descripcion: "Plan de estudios, asignaturas y grafo de prerrequisitos sin ciclos.",
        casosDeUso: ["CU-ADM-01"], reglas: ["RN-01"],
        roles: ["ADMINISTRADOR"], icono: "curricula",
      },
      {
        href: "/admin/aulas", titulo: "Inventario de aulas", codigo: "P-09",
        descripcion: "Aulas y laboratorios con aforo, tipo de ambiente y estado operativo.",
        casosDeUso: ["CU-ADM-02"], reglas: ["RN-03"],
        roles: ["ADMINISTRADOR"], icono: "aulas",
      },
      {
        href: "/admin/padron", titulo: "Docentes y alumnos", codigo: "P-10",
        descripcion: "Padrón maestro de docentes (contrato y horas) y estudiantes (condición).",
        casosDeUso: ["CU-ADM-03"], reglas: [],
        roles: ["ADMINISTRADOR"], icono: "padron",
      },
      {
        href: "/admin/periodo", titulo: "Periodo y calendario", codigo: "P-11",
        descripcion: "Fases del periodo académico y parámetros de créditos y alumnos por sección.",
        casosDeUso: ["F9"], reglas: ["RN-06"],
        roles: ["ADMINISTRADOR", "DIRECTOR_ESCUELA"], icono: "periodo",
      },
      {
        href: "/admin/auditoria", titulo: "Auditoría",
        descripcion: "Registro de cada operación con fecha, hora y usuario responsable.",
        casosDeUso: [], reglas: ["RN-07"],
        roles: ["ADMINISTRADOR"], icono: "auditoria",
      },
    ],
  },
];

export const PANTALLAS: Pantalla[] = MODULOS.flatMap((m) => m.pantallas);

/** Rutas visibles sin iniciar sesión. La cartelera también se muestra en las pantallas de los pabellones. */
export const RUTAS_PUBLICAS = ["/login", "/cartelera"];

export function pantallaDe(pathname: string): Pantalla | undefined {
  return PANTALLAS
    .filter((p) => pathname === p.href || pathname.startsWith(p.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

export function puedeAcceder(rol: Rol, pathname: string): boolean {
  const p = pantallaDe(pathname);
  return !p || p.roles.includes(rol);
}

export function menuPara(rol: Rol): Modulo[] {
  return MODULOS
    .map((m) => ({ ...m, pantallas: m.pantallas.filter((p) => p.roles.includes(rol)) }))
    .filter((m) => m.pantallas.length > 0);
}

export const FASE_LABEL = {
  PLANIFICACION: "Planificación",
  RECOLECCION_DISPONIBILIDAD: "Recolección de disponibilidad",
  PROGRAMACION: "Programación de aulas",
  MATRICULA: "Matrícula regular",
  RECTIFICACION: "Rectificación",
  EN_CURSO: "Clases en curso",
  CERRADO: "Cerrado",
} as const;
