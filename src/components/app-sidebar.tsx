"use client";

import { GraduationCap, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ICONOS } from "@/components/iconos";
import { cn } from "@/lib/utils";
import type { Modulo } from "@/lib/navegacion";

function Enlaces({ modulos, onNavigate }: { modulos: Modulo[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const Inicio = ICONOS.inicio;
  const activo = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  const clase = (on: boolean) =>
    cn(
      "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
      on ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
    );

  return (
    <nav className="grid gap-5">
      <Link href="/" onClick={onNavigate} className={clase(activo("/"))}>
        <Inicio className="size-4" /> Inicio
      </Link>
      {modulos.map((m) => (
        <div key={m.id} className="grid gap-1">
          <p className="px-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{m.titulo}</p>
          {m.pantallas.map((p) => {
            const Icon = ICONOS[p.icono];
            return (
              <Link key={p.href} href={p.href} onClick={onNavigate} className={clase(activo(p.href))}>
                <Icon className="size-4" /> {p.titulo}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function Marca() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <GraduationCap className="size-4.5" />
      </span>
      <span className="grid leading-tight">
        <span className="text-sm font-semibold">ERP Académico</span>
        <span className="text-xs text-muted-foreground">FISI · UNMSM</span>
      </span>
    </Link>
  );
}

export function AppSidebar({ modulos, pie }: { modulos: Modulo[]; pie: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      {/* Escritorio */}
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r bg-sidebar p-4 md:flex print:hidden">
        <Marca />
        <div className="flex-1"><Enlaces modulos={modulos} /></div>
        {pie}
      </aside>

      {/* Móvil */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b bg-sidebar px-4 py-2.5 md:hidden print:hidden">
        <Marca />
        <button
          type="button" aria-label={abierto ? "Cerrar menú" : "Abrir menú"} aria-expanded={abierto}
          onClick={() => setAbierto((v) => !v)}
          className="rounded-lg p-2 hover:bg-sidebar-accent"
        >
          {abierto ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {abierto && (
        <div className="fixed inset-x-0 top-[57px] bottom-0 z-20 flex flex-col gap-6 overflow-y-auto bg-sidebar p-4 md:hidden">
          <Enlaces modulos={modulos} onNavigate={() => setAbierto(false)} />
          {pie}
        </div>
      )}
    </>
  );
}
