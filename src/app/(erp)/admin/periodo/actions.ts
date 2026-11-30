"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FasePeriodo } from "@/generated/prisma/enums";
import { datosDe, entero, errorDeValidacion, type Resultado } from "@/lib/acciones";
import { registrarAuditoria } from "@/lib/auditoria";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { mensajeDeError } from "@/lib/errores";
import { FASES, indiceFase } from "@/lib/fases";
import { requisitosParaFase } from "@/lib/requisitos-fase";

const RUTA = "/admin/periodo";

export async function cambiarFase(destino: FasePeriodo): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  const periodo = await getPeriodoActual();
  if (!periodo) return { ok: false, error: "No hay un periodo vigente." };

  const salto = indiceFase(destino) - indiceFase(periodo.fase);
  if (Math.abs(salto) !== 1) {
    return { ok: false, error: "Solo se puede avanzar o retroceder una fase a la vez." };
  }
  if (salto === 1) {
    const pendientes = (await requisitosParaFase(periodo.idPeriodo, destino)).filter((r) => !r.cumple);
    if (pendientes.length) {
      return { ok: false, error: `No se cumple: ${pendientes.map((r) => r.detalle ?? r.texto).join("; ")}.` };
    }
  }

  try {
    await db.$transaction(async (tx) => {
      // Bloqueo optimista: solo cambia si nadie movió la fase mientras tanto.
      const r = await tx.periodoAcademico.updateMany({
        where: { idPeriodo: periodo.idPeriodo, fase: periodo.fase },
        data: { fase: destino },
      });
      if (r.count === 0) throw new Error("FASE_CAMBIADA");
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: salto === 1 ? "AVANZAR_FASE" : "RETROCEDER_FASE",
        entidad: "periodo_academico", idEntidad: periodo.idPeriodo,
        detalle: { desde: periodo.fase, hacia: destino },
      }, tx);
    });
  } catch (e) {
    if (e instanceof Error && e.message === "FASE_CAMBIADA") {
      return { ok: false, error: "Otra persona cambió la fase hace un momento. Recarga la página." };
    }
    return { ok: false, error: mensajeDeError(e) };
  }

  revalidatePath("/", "layout");
  const label = FASES[indiceFase(destino)].label;
  return { ok: true, mensaje: `Periodo ${periodo.codigo} en fase: ${label}` };
}

const ParametrosSchema = z.object({
  fechaInicio: z.iso.date("Fecha no válida"),
  fechaFin: z.iso.date("Fecha no válida"),
  creditosMinimos: entero("Los créditos mínimos", { min: 1, max: 30 }),
  creditosMaximos: entero("Los créditos máximos", { min: 1, max: 30 }),
  alumnosPorSeccion: entero("Los alumnos por sección", { min: 5, max: 120 }),
})
  .refine((p) => p.creditosMinimos <= p.creditosMaximos, {
    path: ["creditosMaximos"], message: "Debe ser mayor o igual que el mínimo",
  })
  .refine((p) => p.fechaInicio < p.fechaFin, {
    path: ["fechaFin"], message: "Debe ser posterior a la fecha de inicio",
  });

export async function guardarParametros(_prev: Resultado, fd: FormData): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  const periodo = await getPeriodoActual();
  if (!periodo) return { ok: false, error: "No hay un periodo vigente." };

  const parsed = ParametrosSchema.safeParse(datosDe(fd));
  if (!parsed.success) return errorDeValidacion(parsed.error);
  const { fechaInicio, fechaFin, ...resto } = parsed.data;

  try {
    await db.periodoAcademico.update({
      where: { idPeriodo: periodo.idPeriodo },
      data: { ...resto, fechaInicio: new Date(fechaInicio), fechaFin: new Date(fechaFin) },
    });
    await registrarAuditoria({
      idUsuario: usuario.idUsuario, accion: "ACTUALIZAR", entidad: "periodo_academico",
      idEntidad: periodo.idPeriodo, detalle: parsed.data,
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e) };
  }

  revalidatePath("/", "layout");
  return { ok: true, mensaje: "Parámetros del periodo actualizados" };
}
