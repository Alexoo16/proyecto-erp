import { type NextRequest, NextResponse } from "next/server";
import { puedeAcceder, RUTAS_PUBLICAS } from "@/lib/navegacion";
import { decrypt, SESSION_COOKIE } from "@/lib/session";

// Comprobación optimista: solo lee la cookie, sin consultar la base de datos.
// La verificación definitiva la hace requireUsuario() en cada página y acción.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const esPublica = RUTAS_PUBLICAS.some((r) => pathname === r || pathname.startsWith(r + "/"));
  const sesion = await decrypt(req.cookies.get(SESSION_COOKIE)?.value);

  if (!sesion && !esPublica) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
  if (sesion && pathname === "/login") {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }
  if (sesion && !esPublica && !puedeAcceder(sesion.rol, pathname)) {
    return NextResponse.redirect(new URL("/?denegado=1", req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)"],
};
