"use server";

import { revalidatePath } from "next/cache";
import type { Resultado } from "@/lib/acciones";
import { registrarAuditoria } from "@/lib/auditoria";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { mensajeDeError } from "@/lib/errores";
import { errorDeFase } from "@/lib/fase-guard";
import { franjaTexto } from "@/lib/formato";
import { celdasARangos, cubierta, horasDe } from "@/lib/horarios";

const RUTA = "/docente/disponibilidad";

export async function guardarDisponibilidad(_prev: Resultado, fd: FormData): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  if (!usuario.idDocente) return { ok: false, error: "Tu cuenta no está vinculada a un docente." };
  const periodo = await getPeriodoActual();
  if (!periodo) return { ok: false, error: "No hay un periodo vigente." };

  // CU-DOC-01 FA-2: fuera de la ventana de recolección la declaración es de solo lectura.
  const fase = errorDeFase(periodo.fase, ["RECOLECCION_DISPONIBILIDAD"], "La declaración de disponibilidad");
  if (fase) return { ok: false, error: fase };

  let celdas: string[];
  try {
    celdas = JSON.parse(String(fd.get("celdas") ?? "[]"));
    if (!Array.isArray(celdas)) throw new Error();
  } catch {
    return { ok: false, error: "La grilla de disponibilidad no es válida." };
  }
  const rangos = celdasARangos(celdas.map(String));
  const cursos = [...new Set(fd.getAll("cursos").map(Number).filter(Number.isInteger))];

  const docente = await db.docente.findUniqueOrThrow({
    where: { idDocente: usuario.idDocente },
    include: {
      secciones: {
        where: { idPeriodo: periodo.idPeriodo },
        include: { curso: { select: { codigoCurso: true } }, horarios: true },
      },
    },
  });

  // CU-DOC-01 FA-1: las horas declaradas deben cubrir el compromiso contractual.
  const horas = horasDe(rangos);
  if (horas < docente.maxHorasLectivas) {
    return {
      ok: false,
      error: `Marcaste ${horas} h; tu contrato exige declarar al menos ${docente.maxHorasLectivas} h lectivas (CU-DOC-01 FA-1).`,
    };
  }

  // No se puede retirar una franja en la que ya se le asignó una sección.
  for (const s of docente.secciones) {
    const fuera = s.horarios.find((h) => !cubierta(rangos, { dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin }));
    if (fuera) {
      return {
        ok: false,
        error: `Ya tienes asignada ${s.curso.codigoCurso} ${s.codigoSeccion} el ${franjaTexto({ dia: fuera.diaSemana, inicio: fuera.horaInicio, fin: fuera.horaFin })}; no puedes retirar esa franja.`,
      };
    }
  }

  try {
    await db.$transaction(async (tx) => {
      const clave = { idDocente: docente.idDocente, idPeriodo: periodo.idPeriodo };
      await tx.disponibilidadDocente.deleteMany({ where: clave });
      await tx.disponibilidadDocente.createMany({
        data: rangos.map((r) => ({ ...clave, diaSemana: r.dia, horaInicio: r.inicio, horaFin: r.fin })),
      });
      await tx.preferenciaDocente.deleteMany({ where: clave });
      await tx.preferenciaDocente.createMany({ data: cursos.map((idCurso) => ({ ...clave, idCurso })) });
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "DECLARAR_DISPONIBILIDAD", entidad: "disponibilidad_docente",
        idEntidad: docente.idDocente, detalle: { periodo: periodo.codigo, horas, franjas: rangos.length, cursosAfines: cursos.length },
      }, tx);
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e) };
  }

  revalidatePath(RUTA);
  revalidatePath("/asignacion");
  return { ok: true, mensaje: `Declaración registrada: ${horas} h en ${rangos.length} franjas y ${cursos.length} cursos afines` };
}
