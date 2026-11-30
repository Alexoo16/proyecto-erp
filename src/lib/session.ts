import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import type { Rol } from "@/generated/prisma/enums";

// Sesión sin estado: el token firmado solo lleva el id y el rol del usuario.
export type SessionPayload = { idUsuario: number; rol: Rol };

export const SESSION_COOKIE = "erp_session";
const DURACION_MS = 8 * 60 * 60 * 1000; // una jornada

function clave() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Falta SESSION_SECRET en .env");
  return new TextEncoder().encode(secret);
}

export async function encrypt(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(clave());
}

export async function decrypt(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ["HS256"] });
    if (typeof payload.idUsuario !== "number" || typeof payload.rol !== "string") return null;
    return { idUsuario: payload.idUsuario, rol: payload.rol as Rol };
  } catch {
    return null;
  }
}

export async function createSession(payload: SessionPayload) {
  const token = await encrypt(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    // En producción solo viaja por https. COOKIE_SEGURA="0" lo desactiva para presentar
    // desde una laptop en la red local (http://192.168.x.x:3000).
    secure: process.env.COOKIE_SEGURA ? process.env.COOKIE_SEGURA === "1" : process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(Date.now() + DURACION_MS),
  });
}

export async function readSession() {
  const store = await cookies();
  return decrypt(store.get(SESSION_COOKIE)?.value);
}

export async function deleteSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
