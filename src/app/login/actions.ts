"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { registrarAuditoria } from "@/lib/auditoria";
import { db } from "@/lib/db";
import { CUENTAS_DEMO } from "@/lib/demo";
import { createSession, deleteSession, readSession } from "@/lib/session";

export type LoginState = { error?: string; correo?: string } | undefined;

const LoginSchema = z.object({
  correo: z.email("Ingresa un correo válido").trim().toLowerCase(),
  password: z.string().min(1, "Ingresa tu contraseña"),
});

async function iniciarSesion(usuario: { idUsuario: number; rol: Parameters<typeof createSession>[0]["rol"] }, via: string) {
  await createSession({ idUsuario: usuario.idUsuario, rol: usuario.rol });
  await registrarAuditoria({ idUsuario: usuario.idUsuario, accion: "LOGIN", entidad: "usuario", idEntidad: usuario.idUsuario, detalle: { via } });
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = LoginSchema.safeParse({
    correo: formData.get("correo"),
    password: formData.get("password"),
  });
  const correo = String(formData.get("correo") ?? "");
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message, correo };
  }

  const usuario = await db.usuario.findUnique({ where: { correo: parsed.data.correo } });
  const valido = usuario?.activo && (await bcrypt.compare(parsed.data.password, usuario.passwordHash));
  if (!usuario || !valido) {
    return { error: "Correo o contraseña incorrectos", correo };
  }

  await iniciarSesion(usuario, "password");
  redirect("/");
}

/** Acceso rápido para la sustentación. Solo funciona con DEMO_LOGIN=1 y con las cuentas de demostración. */
export async function loginDemo(correo: string) {
  if (process.env.DEMO_LOGIN !== "1" || !CUENTAS_DEMO.some((c) => c.correo === correo)) {
    redirect("/login");
  }
  const usuario = await db.usuario.findUnique({ where: { correo } });
  if (!usuario?.activo) redirect("/login");
  await iniciarSesion(usuario, "demo");
  redirect("/");
}

export async function logout() {
  const sesion = await readSession();
  if (sesion) {
    await registrarAuditoria({ idUsuario: sesion.idUsuario, accion: "LOGOUT", entidad: "usuario", idEntidad: sesion.idUsuario });
  }
  await deleteSession();
  redirect("/login");
}
