"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { datosDe, entero, errorDeValidacion, idOpcional, type Resultado } from "@/lib/acciones";
import { registrarAuditoria } from "@/lib/auditoria";
import { requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { mensajeDeError } from "@/lib/errores";

const RUTA = "/admin/padron";

const nombre = (etiqueta: string) => z.string().trim().min(2, `Indica ${etiqueta}`).max(80);
const correo = z.email("Correo no válido").trim().toLowerCase().max(120);

// Las cuentas nuevas usan su código como contraseña inicial.
const hashInicial = (codigo: string) => bcrypt.hash(codigo, 10);

// ───────────────────────────── Docentes ─────────────────────────────

const DocenteSchema = z.object({
  idDocente: idOpcional,
  codigoDocente: z.string().trim().toUpperCase().regex(/^D\d{4}$/, "Usa un código como D1021"),
  nombres: nombre("los nombres"),
  apellidos: nombre("los apellidos"),
  correoInstitucional: correo,
  tipoContrato: z.enum(["NOMBRADO_TC", "DE", "CONTRATADO_TP"]),
  maxHorasLectivas: entero("Las horas lectivas máximas", { min: 1, max: 40 }),
});

export async function guardarDocente(_prev: Resultado, fd: FormData): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  const parsed = DocenteSchema.safeParse(datosDe(fd));
  if (!parsed.success) return errorDeValidacion(parsed.error);
  const { idDocente, ...datos } = parsed.data;
  const nombreCompleto = `${datos.nombres} ${datos.apellidos}`;

  try {
    await db.$transaction(async (tx) => {
      let idEntidad = idDocente;
      if (idDocente) {
        // El código no cambia al editar (undefined = sin cambios en Prisma).
        await tx.docente.update({ where: { idDocente }, data: { ...datos, codigoDocente: undefined } });
        await tx.usuario.updateMany({ where: { idDocente }, data: { correo: datos.correoInstitucional, nombre: nombreCompleto } });
      } else {
        const d = await tx.docente.create({ data: datos });
        idEntidad = d.idDocente;
        await tx.usuario.create({
          data: {
            correo: datos.correoInstitucional, nombre: nombreCompleto, rol: "DOCENTE",
            idDocente: d.idDocente, passwordHash: await hashInicial(datos.codigoDocente),
          },
        });
      }
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: idDocente ? "ACTUALIZAR" : "CREAR",
        entidad: "docente", idEntidad, detalle: datos,
      }, tx);
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e) };
  }

  revalidatePath(RUTA);
  return { ok: true, mensaje: idDocente ? "Docente actualizado" : "Docente registrado. Su contraseña inicial es su código." };
}

export async function eliminarDocente(idDocente: number): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  try {
    await db.$transaction(async (tx) => {
      // La cuenta se desactiva y se conserva para no perder su rastro en la auditoría.
      await tx.usuario.updateMany({ where: { idDocente }, data: { idDocente: null, activo: false } });
      const d = await tx.docente.delete({ where: { idDocente } });
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "ELIMINAR", entidad: "docente", idEntidad: idDocente,
        detalle: { codigoDocente: d.codigoDocente },
      }, tx);
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e, { enUso: "El docente tiene secciones asignadas; no se puede eliminar." }) };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Docente eliminado" };
}

// ───────────────────────────── Estudiantes ─────────────────────────────

const EstudianteSchema = z.object({
  idEstudiante: idOpcional,
  codigoEstudiante: z.string().trim().regex(/^\d{8}$/, "El código tiene 8 dígitos, por ejemplo 27200046"),
  nombres: nombre("los nombres"),
  apellidos: nombre("los apellidos"),
  correoInstitucional: correo,
  condicionAcademica: z.enum(["REGULAR", "OBSERVADO", "INVICTO"]),
});

export async function guardarEstudiante(_prev: Resultado, fd: FormData): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  const parsed = EstudianteSchema.safeParse(datosDe(fd));
  if (!parsed.success) return errorDeValidacion(parsed.error);
  const { idEstudiante, ...datos } = parsed.data;
  const nombreCompleto = `${datos.nombres} ${datos.apellidos}`;

  const plan = await db.planEstudio.findFirst({ where: { estado: "ACTIVO" } });
  if (!plan) return { ok: false, error: "No hay un plan de estudios activo." };

  try {
    await db.$transaction(async (tx) => {
      let idEntidad = idEstudiante;
      if (idEstudiante) {
        await tx.estudiante.update({ where: { idEstudiante }, data: { ...datos, codigoEstudiante: undefined } });
        await tx.usuario.updateMany({ where: { idEstudiante }, data: { correo: datos.correoInstitucional, nombre: nombreCompleto } });
      } else {
        const e = await tx.estudiante.create({ data: { ...datos, idPlan: plan.idPlan } });
        idEntidad = e.idEstudiante;
        await tx.usuario.create({
          data: {
            correo: datos.correoInstitucional, nombre: nombreCompleto, rol: "ESTUDIANTE",
            idEstudiante: e.idEstudiante, passwordHash: await hashInicial(datos.codigoEstudiante),
          },
        });
      }
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: idEstudiante ? "ACTUALIZAR" : "CREAR",
        entidad: "estudiante", idEntidad, detalle: datos,
      }, tx);
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e) };
  }

  revalidatePath(RUTA);
  return { ok: true, mensaje: idEstudiante ? "Estudiante actualizado" : "Estudiante registrado. Su contraseña inicial es su código." };
}

export async function eliminarEstudiante(idEstudiante: number): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  const usos = await db.estudiante.findUnique({
    where: { idEstudiante },
    select: { codigoEstudiante: true, _count: { select: { historial: true, matriculas: true } } },
  });
  if (!usos) return { ok: false, error: "El estudiante ya no existe. Recarga la página." };
  if (usos._count.historial + usos._count.matriculas > 0) {
    return { ok: false, error: "El estudiante tiene historial académico o matrículas; eliminarlo rompería la trazabilidad (RN-07)." };
  }
  try {
    await db.$transaction(async (tx) => {
      await tx.usuario.updateMany({ where: { idEstudiante }, data: { idEstudiante: null, activo: false } });
      await tx.estudiante.delete({ where: { idEstudiante } });
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "ELIMINAR", entidad: "estudiante", idEntidad: idEstudiante,
        detalle: { codigoEstudiante: usos.codigoEstudiante },
      }, tx);
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e) };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Estudiante eliminado" };
}
