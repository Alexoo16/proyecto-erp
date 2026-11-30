"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { datosDe, entero, errorDeValidacion, idOpcional, type Resultado, textoOpcional } from "@/lib/acciones";
import { registrarAuditoria } from "@/lib/auditoria";
import { requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { mensajeDeError } from "@/lib/errores";

const RUTA = "/admin/aulas";

const AulaSchema = z.object({
  idAula: idOpcional,
  pabellon: z.string().trim().min(1, "Indica el pabellón").max(40),
  numeroAula: z.string().trim().min(1, "Indica el número o nombre del ambiente").max(40),
  aforoMaximo: entero("El aforo", { min: 1, max: 500 }),
  tipoAmbiente: z.enum(["TEORIA", "LABORATORIO"]),
  estadoOperativo: z.enum(["HABILITADO", "MANTENIMIENTO"]),
  equipamiento: textoOpcional(200),
});

export async function guardarAula(_prev: Resultado, fd: FormData): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  const parsed = AulaSchema.safeParse(datosDe(fd));
  if (!parsed.success) return errorDeValidacion(parsed.error);
  const { idAula, ...datos } = parsed.data;

  try {
    const aula = idAula
      ? await db.aula.update({ where: { idAula }, data: datos })
      : await db.aula.create({ data: datos });
    await registrarAuditoria({
      idUsuario: usuario.idUsuario, accion: idAula ? "ACTUALIZAR" : "CREAR",
      entidad: "aula", idEntidad: aula.idAula, detalle: datos,
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e) };
  }

  revalidatePath(RUTA);
  return { ok: true, mensaje: idAula ? "Aula actualizada" : "Aula registrada" };
}

export async function eliminarAula(idAula: number): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  try {
    const aula = await db.aula.delete({ where: { idAula } });
    await registrarAuditoria({
      idUsuario: usuario.idUsuario, accion: "ELIMINAR", entidad: "aula", idEntidad: idAula,
      detalle: { pabellon: aula.pabellon, numeroAula: aula.numeroAula },
    });
  } catch (e) {
    return {
      ok: false,
      error: mensajeDeError(e, { enUso: "El aula tiene horarios registrados. Pásala a mantenimiento en lugar de eliminarla." }),
    };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Aula eliminada" };
}
