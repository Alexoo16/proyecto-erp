import type { Rol } from "@/generated/prisma/enums";

// Cuentas creadas por prisma/seed.ts. La contraseña está en el seed y en el README.
export const CUENTAS_DEMO: { correo: string; rol: Rol; detalle: string }[] = [
  { correo: "estudiante@unmsm.edu.pe", rol: "ESTUDIANTE", detalle: "Matrícula, rectificación, horario" },
  { correo: "docente@unmsm.edu.pe", rol: "DOCENTE", detalle: "Disponibilidad, carga lectiva" },
  { correo: "departamento@unmsm.edu.pe", rol: "DIRECTOR_DEPARTAMENTO", detalle: "Asignación de docentes" },
  { correo: "escuela@unmsm.edu.pe", rol: "DIRECTOR_ESCUELA", detalle: "Demanda, programación, periodo" },
  { correo: "admin@unmsm.edu.pe", rol: "ADMINISTRADOR", detalle: "Catálogos maestros, auditoría" },
];
