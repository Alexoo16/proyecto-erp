import { GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ahoraEnLima, clasesPublicadas } from "@/lib/cartelera";
import { DIAS } from "@/lib/formato";
import { Cartelera } from "./cartelera";

export const metadata: Metadata = { title: "Cartelera digital" };

// Pública (CU-INF-03): se ve sin iniciar sesión, en la web y en las pantallas de los pabellones.
export default async function CarteleraPage({ searchParams }: PageProps<"/cartelera">) {
  await connection();
  const sp = await searchParams;
  const tv = sp.modo === "tv";
  const { periodo, clases } = await clasesPublicadas();
  const ahora = ahoraEnLima();
  const diaInicial = DIAS.find((d) => d === sp.dia) ?? ahora.dia ?? "LUNES";

  return (
    <div className={tv ? "min-h-svh bg-neutral-950 text-neutral-50" : "min-h-svh bg-muted/30"}>
      <header className={tv ? "border-b border-white/10 px-6 py-4" : "border-b bg-background px-4 py-3 md:px-8"}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-5" />
            </span>
            <div className="leading-tight">
              <h1 className={tv ? "text-2xl font-semibold" : "text-lg font-semibold"}>Cartelera digital de aulas</h1>
              <p className={tv ? "text-sm text-neutral-400" : "text-xs text-muted-foreground"}>
                FISI · UNMSM{periodo ? ` · Periodo ${periodo}` : ""}
              </p>
            </div>
          </div>
          {!tv && (
            <div className="flex items-center gap-3 text-sm">
              <Link href="/cartelera?modo=tv" className="hidden text-muted-foreground underline-offset-4 hover:underline sm:inline">Modo pantalla</Link>
              <Link href="/" className="text-primary underline-offset-4 hover:underline">Ingresar al ERP</Link>
            </div>
          )}
        </div>
      </header>

      <main className={tv ? "mx-auto max-w-7xl px-6 py-6" : "mx-auto max-w-7xl px-4 py-6 md:px-8"}>
        <Cartelera
          clases={clases}
          diaInicial={diaInicial}
          ahora={ahora}
          tv={tv}
          generado={new Date().toISOString()}
        />
      </main>
    </div>
  );
}
