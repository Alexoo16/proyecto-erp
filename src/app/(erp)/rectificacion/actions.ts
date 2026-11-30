"use server";

import { revalidatePath } from "next/cache";
import type { Resultado } from "@/lib/acciones";
import { requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { fallo, ReglaError } from "@/lib/errores";
import { cambiarSeccion, incorporarAsignatura, retirarAsignatura } from "@/lib/rectificacion";

async function estudiante() {
  const u = await requireUsuario("/rectificacion");
  if (!u.idEstudiante) throw new ReglaError("Tu cuenta no está vinculada a un estudiante.");
  return { idEstudiante: u.idEstudiante, idUsuario: u.idUsuario };
}

function refrescar() {
  revalidatePath("/rectificacion");
  revalidatePath("/mi-horario");
  revalidatePath("/docente/carga");
}

export async function cambiar(idDetalle: number, idSeccionDestino: number): Promise<Resultado> {
  try {
    const r = await cambiarSeccion(db, { ...(await estudiante()), idDetalle, idSeccionDestino });
    refrescar();
    return { ok: true, mensaje: `Cambio realizado: ${r.desde} → ${r.hacia}. Tu vacante anterior quedó libre.` };
  } catch (e) {
    revalidatePath("/rectificacion");
    return fallo(e);
  }
}

export async function retirar(idDetalle: number): Promise<Resultado> {
  try {
    const r = await retirarAsignatura(db, { ...(await estudiante()), idDetalle });
    refrescar();
    return { ok: true, mensaje: `Retiraste ${r.etiqueta}. Te quedan ${r.creditos} créditos.` };
  } catch (e) {
    return fallo(e);
  }
}

export async function incorporar(idSeccion: number): Promise<Resultado> {
  try {
    const r = await incorporarAsignatura(db, { ...(await estudiante()), idSeccion });
    refrescar();
    return { ok: true, mensaje: `Te incorporaste a ${r.etiqueta}. Ahora llevas ${r.creditos} créditos.` };
  } catch (e) {
    revalidatePath("/rectificacion");
    return fallo(e);
  }
}
