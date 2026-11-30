"use server";

import { revalidatePath } from "next/cache";
import type { Resultado } from "@/lib/acciones";
import { asignarPendientes, cargaPorDocente, evaluar } from "@/lib/asignacion";
import { bloquearPeriodo, cargarAsignacion } from "@/lib/asignacion-datos";
import { registrarAuditoria } from "@/lib/auditoria";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { fallo, ReglaError } from "@/lib/errores";
import { errorDeFase } from "@/lib/fase-guard";

const RUTA = "/asignacion";

async function contexto() {
  const usuario = await requireUsuario(RUTA);
  const periodo = await getPeriodoActual();
  if (!periodo) throw new ReglaError("No hay un periodo vigente.");
  const fase = errorDeFase(periodo.fase, ["RECOLECCION_DISPONIBILIDAD"], "La asignación de carga docente");
  if (fase) throw new ReglaError(fase);
  return { usuario, periodo };
}

function refrescar() {
  revalidatePath(RUTA);
  revalidatePath("/admin/periodo");
  revalidatePath("/docente", "layout");
}

/** CU-DOC-02: vincula un docente a una sección validando disponibilidad, cruces y techo contractual. */
export async function asignarDocente(idSeccion: number, idDocente: number): Promise<Resultado> {
  try {
    const { usuario, periodo } = await contexto();
    const etiqueta = await db.$transaction(async (tx) => {
      await bloquearPeriodo(tx, periodo.idPeriodo);
      const { secciones, docentes } = await cargarAsignacion(tx, periodo.idPeriodo);
      const seccion = secciones.find((s) => s.idSeccion === idSeccion);
      const docente = docentes.find((d) => d.idDocente === idDocente);
      if (!seccion || !docente) throw new ReglaError("La sección o el docente ya no existen. Recarga la página.");
      if (seccion.estado === "HABILITADA") throw new ReglaError("La sección ya está habilitada; no se puede cambiar su docente aquí.");

      const c = evaluar(seccion, docente, cargaPorDocente(secciones));
      if (!c.compatible) throw new ReglaError(`No se puede asignar: ${c.motivos.join("; ")}.`);

      await tx.seccion.update({ where: { idSeccion }, data: { idDocente, estado: "ASIGNADA" } });
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "ASIGNAR_DOCENTE", entidad: "seccion", idEntidad: idSeccion,
        detalle: { seccion: seccion.etiqueta, docente: docente.codigo, anterior: seccion.idDocente },
      }, tx);
      return `${seccion.etiqueta} → ${docente.nombre}`;
    });
    refrescar();
    return { ok: true, mensaje: `Asignado: ${etiqueta}` };
  } catch (e) {
    return fallo(e);
  }
}

export async function quitarDocente(idSeccion: number): Promise<Resultado> {
  try {
    const { usuario, periodo } = await contexto();
    await db.$transaction(async (tx) => {
      await bloquearPeriodo(tx, periodo.idPeriodo);
      const r = await tx.seccion.updateMany({
        where: { idSeccion, idPeriodo: periodo.idPeriodo, estado: "ASIGNADA" },
        data: { idDocente: null, estado: "PROPUESTA" },
      });
      if (r.count === 0) throw new ReglaError("La sección no tiene un docente que se pueda quitar.");
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "QUITAR_DOCENTE", entidad: "seccion", idEntidad: idSeccion,
      }, tx);
    });
    refrescar();
    return { ok: true, mensaje: "Docente retirado de la sección" };
  } catch (e) {
    return fallo(e);
  }
}

/** Propone y aplica una asignación para todas las secciones sin docente (el director puede ajustarla después). */
export async function asignarAutomaticamente(): Promise<Resultado> {
  try {
    const { usuario, periodo } = await contexto();
    const { nuevas, pendientes } = await db.$transaction(async (tx) => {
      await bloquearPeriodo(tx, periodo.idPeriodo);
      const { secciones, docentes } = await cargarAsignacion(tx, periodo.idPeriodo);
      const nuevas = asignarPendientes(secciones, docentes);
      for (const [idSeccion, idDocente] of nuevas) {
        await tx.seccion.update({ where: { idSeccion }, data: { idDocente, estado: "ASIGNADA" } });
      }
      const pendientes = secciones.filter((s) => s.idDocente == null).length - nuevas.size;
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "ASIGNACION_AUTOMATICA", entidad: "periodo_academico",
        idEntidad: periodo.idPeriodo, detalle: { asignadas: nuevas.size, sinCandidato: pendientes },
      }, tx);
      return { nuevas, pendientes };
    });
    refrescar();
    return {
      ok: true,
      mensaje: pendientes
        ? `Se asignaron ${nuevas.size} secciones; ${pendientes} no tienen docente compatible.`
        : `Se asignaron ${nuevas.size} secciones. Todas tienen docente.`,
    };
  } catch (e) {
    return fallo(e);
  }
}
