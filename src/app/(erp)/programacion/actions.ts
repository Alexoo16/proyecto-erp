"use server";

import { revalidatePath } from "next/cache";
import type { Resultado } from "@/lib/acciones";
import { asignarAulasPendientes, evaluarAula } from "@/lib/aulas";
import { bloquearPeriodo } from "@/lib/asignacion-datos";
import { registrarAuditoria } from "@/lib/auditoria";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { fallo, ReglaError } from "@/lib/errores";
import { errorDeFase } from "@/lib/fase-guard";
import { cargarProgramacion, sincronizarEstados } from "@/lib/programacion-datos";

const RUTA = "/programacion";

async function contexto() {
  const usuario = await requireUsuario(RUTA);
  const periodo = await getPeriodoActual();
  if (!periodo) throw new ReglaError("No hay un periodo vigente.");
  const fase = errorDeFase(periodo.fase, ["PROGRAMACION"], "La programación de aulas");
  if (fase) throw new ReglaError(fase);
  return { usuario, periodo };
}

function refrescar() {
  revalidatePath(RUTA);
  revalidatePath("/cartelera");
  revalidatePath("/admin/periodo");
  revalidatePath("/admin/aulas");
}

/** CU-INF-02 pasos 4–7: reserva un ambiente para una sesión validando tipo, aforo y colisiones. */
export async function asignarAula(idHorario: number, idAula: number): Promise<Resultado> {
  try {
    const { usuario, periodo } = await contexto();
    const texto = await db.$transaction(async (tx) => {
      await bloquearPeriodo(tx, periodo.idPeriodo);
      const { sesiones, ambientes } = await cargarProgramacion(tx, periodo.idPeriodo);
      const sesion = sesiones.find((s) => s.idHorario === idHorario);
      const aula = ambientes.find((a) => a.idAula === idAula);
      if (!sesion || !aula) throw new ReglaError("La sesión o el aula ya no existen. Recarga la página.");

      const ev = evaluarAula(sesion, aula, sesiones);
      if (!ev.apta) throw new ReglaError(`No se puede usar ${aula.nombre}: ${ev.motivos.join("; ")}.`);

      // La base de datos vuelve a validar aforo (trigger) y colisiones (EXCLUDE) al escribir.
      await tx.horarioClase.update({ where: { idHorario }, data: { idAula } });
      await sincronizarEstados(tx, [sesion.idSeccion]);
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "ASIGNAR_AULA", entidad: "horario_clase", idEntidad: idHorario,
        detalle: { seccion: sesion.etiqueta, aula: aula.nombre, anterior: sesion.idAula },
      }, tx);
      return `${sesion.etiqueta} → ${aula.nombre}`;
    });
    refrescar();
    return { ok: true, mensaje: `Aula reservada: ${texto}` };
  } catch (e) {
    return fallo(e);
  }
}

export async function liberarAula(idHorario: number): Promise<Resultado> {
  try {
    const { usuario, periodo } = await contexto();
    await db.$transaction(async (tx) => {
      await bloquearPeriodo(tx, periodo.idPeriodo);
      const h = await tx.horarioClase.findUnique({ where: { idHorario }, select: { idSeccion: true, idAula: true } });
      if (!h?.idAula) throw new ReglaError("La sesión no tiene aula asignada.");
      await tx.horarioClase.update({ where: { idHorario }, data: { idAula: null } });
      await sincronizarEstados(tx, [h.idSeccion]);
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "LIBERAR_AULA", entidad: "horario_clase", idEntidad: idHorario,
        detalle: { aula: h.idAula },
      }, tx);
    });
    refrescar();
    return { ok: true, mensaje: "Aula liberada; la sección vuelve a estado ASIGNADA" };
  } catch (e) {
    return fallo(e);
  }
}

/** Asigna aula a todas las sesiones pendientes y habilita las secciones que quedan completas. */
export async function asignarAulasAutomaticamente(): Promise<Resultado> {
  try {
    const { usuario, periodo } = await contexto();
    const r = await db.$transaction(async (tx) => {
      await bloquearPeriodo(tx, periodo.idPeriodo);
      const { sesiones, ambientes } = await cargarProgramacion(tx, periodo.idPeriodo);
      const nuevas = asignarAulasPendientes(sesiones, ambientes);
      for (const [idHorario, idAula] of nuevas) {
        await tx.horarioClase.update({ where: { idHorario }, data: { idAula } });
      }
      await sincronizarEstados(tx, [...new Set(sesiones.map((s) => s.idSeccion))]);
      const sinAula = sesiones.filter((s) => s.idAula == null).length - nuevas.size;
      const habilitadas = await tx.seccion.count({ where: { idPeriodo: periodo.idPeriodo, estado: "HABILITADA" } });
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "PROGRAMACION_AUTOMATICA", entidad: "periodo_academico",
        idEntidad: periodo.idPeriodo, detalle: { sesionesAsignadas: nuevas.size, sinAula, seccionesHabilitadas: habilitadas },
      }, tx);
      return { asignadas: nuevas.size, sinAula, habilitadas };
    });
    refrescar();
    return {
      ok: true,
      mensaje: r.sinAula
        ? `Se reservaron ${r.asignadas} sesiones; ${r.sinAula} siguen sin aula. ${r.habilitadas} secciones habilitadas.`
        : `Se reservaron ${r.asignadas} sesiones. ${r.habilitadas} secciones habilitadas para matrícula.`,
    };
  } catch (e) {
    return fallo(e);
  }
}
