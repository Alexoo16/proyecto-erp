"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { datosDe, entero, errorDeValidacion, idOpcional, type Resultado } from "@/lib/acciones";
import { registrarAuditoria } from "@/lib/auditoria";
import { requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { mensajeDeError } from "@/lib/errores";

const RUTA = "/admin/curricula";

const CursoSchema = z.object({
  idCurso: idOpcional,
  codigoCurso: z.string().trim().toUpperCase().regex(/^[A-Z]{2,5}\d{3}$/, "Usa un código como SIS301"),
  nombreCurso: z.string().trim().min(3, "Indica el nombre del curso").max(120),
  creditos: entero("Los créditos", { min: 1, max: 10 }),
  cicloNivel: entero("El ciclo", { min: 1, max: 10 }),
  tipoCurso: z.enum(["OBLIGATORIO", "ELECTIVO"]),
  horasTeoria: entero("Las horas de teoría", { min: 0, max: 10 }),
  horasLab: entero("Las horas de laboratorio", { min: 0, max: 10 }),
}).refine((c) => c.horasTeoria + c.horasLab > 0, {
  path: ["horasTeoria"], message: "El curso necesita al menos una hora de teoría o laboratorio",
});

export async function guardarCurso(_prev: Resultado, fd: FormData): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  const parsed = CursoSchema.safeParse(datosDe(fd));
  if (!parsed.success) return errorDeValidacion(parsed.error);
  const { idCurso, ...datos } = parsed.data;
  const requisitos = [...new Set(fd.getAll("requisitos").map(Number).filter(Number.isInteger))];

  const plan = await db.planEstudio.findFirst({ where: { estado: "ACTIVO" } });
  if (!plan) return { ok: false, error: "No hay un plan de estudios activo." };

  try {
    await db.$transaction(async (tx) => {
      const curso = idCurso
        ? await tx.curso.update({ where: { idCurso }, data: datos })
        : await tx.curso.create({ data: { ...datos, idPlan: plan.idPlan } });

      const actuales = await tx.prerrequisito.findMany({ where: { idCurso: curso.idCurso } });
      const quitar = actuales.filter((p) => !requisitos.includes(p.idCursoRequisito));
      const agregar = requisitos.filter((r) => !actuales.some((p) => p.idCursoRequisito === r));

      await tx.prerrequisito.deleteMany({ where: { idPrerrequisito: { in: quitar.map((p) => p.idPrerrequisito) } } });
      // Uno por uno: el trigger RI-01 valida cada arista contra el grafo ya actualizado.
      for (const idCursoRequisito of agregar) {
        await tx.prerrequisito.create({ data: { idCurso: curso.idCurso, idCursoRequisito } });
      }

      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: idCurso ? "ACTUALIZAR" : "CREAR",
        entidad: "curso", idEntidad: curso.idCurso,
        detalle: { ...datos, prerrequisitosAgregados: agregar, prerrequisitosQuitados: quitar.map((p) => p.idCursoRequisito) },
      }, tx);
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e) };
  }

  revalidatePath(RUTA);
  return { ok: true, mensaje: idCurso ? `Curso ${datos.codigoCurso} actualizado` : `Curso ${datos.codigoCurso} creado` };
}

export async function eliminarCurso(idCurso: number): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  try {
    const curso = await db.curso.delete({ where: { idCurso } });
    await registrarAuditoria({
      idUsuario: usuario.idUsuario, accion: "ELIMINAR", entidad: "curso", idEntidad: idCurso,
      detalle: { codigoCurso: curso.codigoCurso },
    });
  } catch (e) {
    return {
      ok: false,
      error: mensajeDeError(e, { enUso: "El curso tiene historial académico o secciones; no se puede eliminar sin perder trazabilidad." }),
    };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Curso eliminado" };
}
