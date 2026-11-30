"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Resultado } from "@/lib/acciones";
import { requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { fallo } from "@/lib/errores";
import { matricular } from "@/lib/matricula";

const Entrada = z.array(z.number().int().positive()).min(1, "Selecciona al menos una sección.").max(12);

/** CU-ACA-01: el estudiante confirma su matrícula; todas las reglas se vuelven a validar en el servidor. */
export async function matricularme(idSecciones: number[]): Promise<Resultado> {
  const usuario = await requireUsuario("/matricula");
  if (!usuario.idEstudiante) return { ok: false, error: "Tu cuenta no está vinculada a un estudiante." };
  const parsed = Entrada.safeParse(idSecciones);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  try {
    const r = await matricular(db, { idEstudiante: usuario.idEstudiante, idSecciones: parsed.data, idUsuario: usuario.idUsuario });
    revalidatePath("/matricula");
    revalidatePath("/mi-horario");
    return { ok: true, mensaje: `Matrícula oficializada: ${r.secciones.length} cursos, ${r.creditos} créditos` };
  } catch (e) {
    revalidatePath("/matricula"); // refresca las vacantes si alguna se agotó (FA-2)
    return fallo(e);
  }
}
