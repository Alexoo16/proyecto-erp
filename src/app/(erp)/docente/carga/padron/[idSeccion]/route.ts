import { padronSeccion } from "@/lib/carga-docente";
import { getUsuarioActual } from "@/lib/dal";

const celda = (v: string) => `"${v.replaceAll('"', '""')}"`;

/** CU-DOC-03 paso 5: exporta el padrón de la sección a CSV (abre directo en Excel). Solo para su docente. */
export async function GET(_req: Request, ctx: RouteContext<"/docente/carga/padron/[idSeccion]">) {
  const usuario = await getUsuarioActual();
  if (!usuario || usuario.rol !== "DOCENTE" || !usuario.idDocente) {
    return new Response("No autorizado", { status: 403 });
  }
  const { idSeccion } = await ctx.params;
  const padron = await padronSeccion(Number(idSeccion), usuario.idDocente);
  if (!padron) return new Response("Sección no encontrada", { status: 404 });

  const filas = [
    ["N.°", "Código", "Apellidos", "Nombres", "Correo institucional", "Inscripción"],
    ...padron.alumnos.map((a, i) => [String(i + 1), a.codigo, a.apellidos, a.nombres, a.correo, a.via]),
  ];
  // BOM para que Excel reconozca UTF-8 (tildes y eñes).
  const csv = "﻿" + filas.map((f) => f.map(celda).join(",")).join("\r\n");
  const archivo = `padron_${padron.periodo}_${padron.etiqueta.replace(" ", "_")}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${archivo}"`,
      "Cache-Control": "no-store",
    },
  });
}
