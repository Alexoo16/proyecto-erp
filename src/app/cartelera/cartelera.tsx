"use client";

import { Radio, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { DiaSemana } from "@/generated/prisma/enums";
import { DIA_CORTO, DIA_LABEL, DIAS, hora } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Clase = {
  idHorario: number;
  dia: DiaSemana;
  inicio: number;
  fin: number;
  tipo: "TEORIA" | "LABORATORIO";
  codigoCurso: string;
  nombreCurso: string;
  seccion: string;
  docente: string;
  pabellon: string;
  aula: string;
};

const REFRESCO_MS = 15_000;

export function Cartelera({
  clases, diaInicial, ahora, tv, generado,
}: {
  clases: Clase[];
  diaInicial: DiaSemana;
  ahora: { dia: DiaSemana | null; minuto: number };
  tv: boolean;
  generado: string;
}) {
  const router = useRouter();
  const [dia, setDia] = useState<DiaSemana>(diaInicial);
  const [texto, setTexto] = useState("");
  const [pabellon, setPabellon] = useState("");

  // «Tiempo real»: la consulta se repite periódicamente; un cambio de aula aparece sin reimprimir nada.
  useEffect(() => {
    const id = setInterval(() => router.refresh(), REFRESCO_MS);
    return () => clearInterval(id);
  }, [router]);

  const esHoy = ahora.dia === dia;
  const pabellones = [...new Set(clases.map((c) => c.pabellon))].sort();
  const t = texto.trim().toLowerCase();
  let visibles = clases
    .filter((c) => c.dia === dia)
    .filter((c) => !pabellon || c.pabellon === pabellon)
    .filter((c) => !t || `${c.codigoCurso} ${c.nombreCurso} ${c.docente} ${c.pabellon} ${c.aula}`.toLowerCase().includes(t))
    .sort((a, b) => a.inicio - b.inicio || a.codigoCurso.localeCompare(b.codigoCurso));

  // En modo pantalla se muestra lo que está en curso y lo que empieza en las próximas dos horas.
  if (tv && esHoy) visibles = visibles.filter((c) => c.fin > ahora.minuto && c.inicio < ahora.minuto + 120);

  const bloques = [...new Set(visibles.map((c) => c.inicio))];
  const actualizado = new Date(generado).toLocaleTimeString("es-PE", { timeZone: "America/Lima" });

  return (
    <div className="grid grid-cols-1 gap-5">
      {!tv && (
        <div className="grid gap-3">
          <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1" role="tablist" aria-label="Día">
            {DIAS.map((d) => (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={d === dia}
                onClick={() => setDia(d)}
                className={cn(
                  "flex-1 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                  d === dia ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="hidden sm:inline">{DIA_LABEL[d]}</span>
                <span className="sm:hidden">{DIA_CORTO[d]}</span>
                {ahora.dia === d && <span className="ml-1 text-xs text-primary">· hoy</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-48 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Buscar" className="bg-background pl-8" value={texto} onChange={(e) => setTexto(e.target.value)}
                placeholder="Curso, código, docente o aula"
              />
            </div>
            <NativeSelect aria-label="Pabellón" value={pabellon} onChange={(e) => setPabellon(e.target.value)} className="w-44 bg-background">
              <option value="">Todos los pabellones</option>
              {pabellones.map((p) => <option key={p} value={p}>Pabellón {p}</option>)}
            </NativeSelect>
          </div>
        </div>
      )}

      <p className={cn("flex items-center gap-2 text-xs", tv ? "text-base text-neutral-400" : "text-muted-foreground")}>
        <Radio className="size-3.5 text-emerald-500" />
        {tv ? `${DIA_LABEL[dia]} · ` : ""}Actualizado {actualizado} · se refresca cada {REFRESCO_MS / 1000} s
      </p>

      {visibles.length === 0 ? (
        <p className={cn("rounded-xl border border-dashed px-4 py-10 text-center", tv ? "border-white/20 text-xl text-neutral-400" : "text-muted-foreground")}>
          {clases.length === 0
            ? "La distribución de aulas se publicará cuando las secciones queden habilitadas."
            : "No se encontraron clases programadas con los criterios seleccionados."}
        </p>
      ) : (
        bloques.map((inicio) => (
          <section key={inicio} className="grid gap-2">
            <h2 className={cn("font-semibold tabular-nums", tv ? "text-2xl" : "text-sm text-muted-foreground")}>{hora(inicio)}</h2>
            <div className={cn("grid gap-2", tv ? "md:grid-cols-2 xl:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-3")}>
              {visibles.filter((c) => c.inicio === inicio).map((c) => {
                const enCurso = esHoy && c.inicio <= ahora.minuto && ahora.minuto < c.fin;
                return (
                  <article
                    key={c.idHorario}
                    className={cn(
                      "grid gap-1 rounded-xl border p-3",
                      tv ? "border-white/10 bg-white/5 p-4" : "bg-background",
                      enCurso && (tv ? "border-emerald-400/60 bg-emerald-400/10" : "border-emerald-600/50 ring-2 ring-emerald-600/20"),
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={cn("font-mono font-medium", tv ? "text-lg" : "text-xs")}>{c.codigoCurso} {c.seccion}</span>
                      <span className={cn("text-xs tabular-nums", tv ? "text-base text-neutral-400" : "text-muted-foreground")}>
                        {hora(c.inicio)}–{hora(c.fin)}
                      </span>
                    </div>
                    <p className={cn("leading-snug font-medium", tv ? "text-xl" : "text-sm")}>{c.nombreCurso}</p>
                    <p className={cn(tv ? "text-base text-neutral-300" : "text-xs text-muted-foreground")}>
                      {c.docente} · {c.tipo === "TEORIA" ? "Teoría" : "Laboratorio"}
                    </p>
                    <p className={cn("font-semibold", tv ? "text-2xl text-emerald-300" : "text-sm text-primary")}>
                      {c.aula} <span className={cn("font-normal", tv ? "text-base text-neutral-400" : "text-xs text-muted-foreground")}>· Pabellón {c.pabellon}</span>
                    </p>
                    {enCurso && <span className={cn("text-xs font-medium", tv ? "text-emerald-300" : "text-emerald-700")}>En curso</span>}
                  </article>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
