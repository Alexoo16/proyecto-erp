import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { pantallaDe } from "@/lib/navegacion";
import { readSession } from "@/lib/session";

// Capa de acceso a datos: la verificación real de sesión y rol ocurre aquí,
// cerca de los datos. El proxy solo hace una comprobación optimista.

export const getUsuarioActual = cache(async () => {
  const sesion = await readSession();
  if (!sesion) return null;
  const usuario = await db.usuario.findUnique({
    where: { idUsuario: sesion.idUsuario },
    select: {
      idUsuario: true, correo: true, nombre: true, rol: true, activo: true,
      idEstudiante: true, idDocente: true,
    },
  });
  return usuario?.activo ? usuario : null;
});

export type UsuarioActual = NonNullable<Awaited<ReturnType<typeof getUsuarioActual>>>;

/** Exige sesión. Si se pasa la ruta, exige además que el rol tenga acceso a esa pantalla. */
export async function requireUsuario(ruta?: string): Promise<UsuarioActual> {
  const usuario = await getUsuarioActual();
  if (!usuario) redirect("/login");
  if (ruta) {
    const pantalla = pantallaDe(ruta);
    if (pantalla && !pantalla.roles.includes(usuario.rol)) redirect("/?denegado=1");
  }
  return usuario;
}

export const getPeriodoActual = cache(async () =>
  db.periodoAcademico.findFirst({ where: { esActual: true } }),
);
