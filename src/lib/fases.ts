import type { FasePeriodo, Rol } from "@/generated/prisma/enums";
import { FASE_LABEL } from "@/lib/navegacion";

// Secuencia de fases del periodo académico (F9). Cada fase habilita un macroproceso del cap. 5.4.
export const FASES: { fase: FasePeriodo; label: string; macroproceso: string; quien: string; descripcion: string }[] = [
  {
    fase: "PLANIFICACION", label: FASE_LABEL.PLANIFICACION, macroproceso: "M1", quien: "Director de Escuela",
    descripcion: "Se proyecta la demanda con el historial académico y se aprueba la oferta de secciones.",
  },
  {
    fase: "RECOLECCION_DISPONIBILIDAD", label: FASE_LABEL.RECOLECCION_DISPONIBILIDAD, macroproceso: "M2", quien: "Docentes y Director de Departamento",
    descripcion: "Los docentes declaran sus franjas libres y el departamento asigna un titular a cada sección.",
  },
  {
    fase: "PROGRAMACION", label: FASE_LABEL.PROGRAMACION, macroproceso: "M3", quien: "Planificador logístico",
    descripcion: "Se asigna un aula a cada sesión validando aforo y colisiones, y se habilitan las secciones.",
  },
  {
    fase: "MATRICULA", label: FASE_LABEL.MATRICULA, macroproceso: "M4", quien: "Estudiantes",
    descripcion: "Los estudiantes se matriculan con validación de prerrequisitos, cruces, créditos y vacantes.",
  },
  {
    fase: "RECTIFICACION", label: FASE_LABEL.RECTIFICACION, macroproceso: "M5", quien: "Estudiantes",
    descripcion: "Cambios de sección, retiros e incorporaciones en línea, sin ventanilla.",
  },
  {
    fase: "EN_CURSO", label: FASE_LABEL.EN_CURSO, macroproceso: "—", quien: "Comunidad FISI",
    descripcion: "Se dictan las clases; la cartelera y los padrones quedan como consulta.",
  },
  {
    fase: "CERRADO", label: FASE_LABEL.CERRADO, macroproceso: "F11", quien: "Dirección de Escuela",
    descripcion: "El periodo termina y sus actas alimentan la proyección del siguiente.",
  },
];

export function indiceFase(f: FasePeriodo) {
  return FASES.findIndex((x) => x.fase === f);
}

type Accion = { href: string; texto: string; boton: string };

/** Qué le toca hacer a cada rol en la fase actual (se muestra en la pantalla de inicio). */
const ACCIONES: Partial<Record<FasePeriodo, Partial<Record<Rol, Accion>>>> = {
  PLANIFICACION: {
    DIRECTOR_ESCUELA: { href: "/demanda", texto: "Revisa la proyección de demanda y aprueba la oferta de secciones.", boton: "Proyectar demanda" },
    ADMINISTRADOR: { href: "/admin/aulas", texto: "Verifica que el inventario de aulas y el plan de estudios estén al día.", boton: "Revisar aulas" },
  },
  RECOLECCION_DISPONIBILIDAD: {
    DOCENTE: { href: "/docente/disponibilidad", texto: "La ventana de disponibilidad está abierta: declara tus franjas y cursos afines.", boton: "Declarar disponibilidad" },
    DIRECTOR_DEPARTAMENTO: { href: "/asignacion", texto: "Asigna un docente titular a cada sección (RN-02).", boton: "Asignar docentes" },
    DIRECTOR_ESCUELA: { href: "/admin/periodo", texto: "Cuando todas las secciones tengan docente, avanza a la programación de aulas.", boton: "Ver periodo" },
  },
  PROGRAMACION: {
    DIRECTOR_ESCUELA: { href: "/programacion", texto: "Asigna aula a cada sesión; las secciones completas quedan habilitadas.", boton: "Programar aulas" },
    ADMINISTRADOR: { href: "/programacion", texto: "Asigna aula a cada sesión; las secciones completas quedan habilitadas.", boton: "Programar aulas" },
    DOCENTE: { href: "/docente/carga", texto: "Tu carga lectiva ya está asignada; las aulas se publican al terminar la programación.", boton: "Ver mi carga" },
  },
  MATRICULA: {
    ESTUDIANTE: { href: "/matricula", texto: "La matrícula regular está abierta.", boton: "Matricularme" },
    DIRECTOR_ESCUELA: { href: "/admin/periodo", texto: "La matrícula está en curso; al terminar, abre la rectificación.", boton: "Ver periodo" },
    DOCENTE: { href: "/docente/carga", texto: "Tus padrones se actualizan en vivo mientras los alumnos se matriculan.", boton: "Ver mi carga" },
  },
  RECTIFICACION: {
    ESTUDIANTE: { href: "/rectificacion", texto: "La rectificación está abierta: cambia de sección, retira o incorpora cursos sin ventanilla.", boton: "Rectificar" },
    DOCENTE: { href: "/docente/carga", texto: "Revisa el padrón actualizado tras la rectificación.", boton: "Ver mi carga" },
  },
  EN_CURSO: {
    ESTUDIANTE: { href: "/mi-horario", texto: "Consulta tu horario con pabellón y aula.", boton: "Mi horario" },
    DOCENTE: { href: "/docente/carga", texto: "Consulta tu cronograma y padrón oficial.", boton: "Ver mi carga" },
  },
};

export function accionRecomendada(fase: FasePeriodo, rol: Rol): Accion | null {
  return ACCIONES[fase]?.[rol] ?? null;
}
