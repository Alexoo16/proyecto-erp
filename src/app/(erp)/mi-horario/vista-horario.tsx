"use client";

import { CalendarRange, List, Printer } from "lucide-react";
import { useState } from "react";
import { type Bloque, HorarioSemanal } from "@/components/horario-semanal";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DiaSemana, TipoSesion } from "@/generated/prisma/enums";
import { franjaTexto, ordenarSesiones } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Curso = {
  color: number;
  idSeccion: number;
  codigo: string;
  nombre: string;
  creditos: number;
  seccion: string;
  docente: string;
  sesiones: { dia: DiaSemana; inicio: number; fin: number; tipo: TipoSesion; pabellon: string | null; aula: string | null }[];
};

export function VistaHorario({ cursos }: { cursos: Curso[] }) {
  const [vista, setVista] = useState<"semana" | "lista">("semana");

  const bloques: Bloque[] = cursos.flatMap((c) =>
    c.sesiones.map((s) => ({
      clave: `${c.idSeccion}-${s.dia}-${s.inicio}`,
      dia: s.dia, inicio: s.inicio, fin: s.fin, color: c.color,
      titulo: `${c.codigo} ${c.seccion} · ${s.tipo === "TEORIA" ? "T" : "L"}`,
      lugar: s.aula ? `${s.aula} · Pab. ${s.pabellon}` : "Aula por asignar",
      detalle: c.docente,
    })),
  );

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Vista">
          {([["semana", "Semana", CalendarRange], ["lista", "Lista", List]] as const).map(([v, label, Icon]) => (
            <button
              key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                vista === v ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        <Button variant="outline" onClick={() => window.print()}><Printer /> Imprimir o guardar PDF</Button>
      </div>

      <div className={cn("rounded-xl border bg-card p-3", vista !== "semana" && "hidden print:block")}>
        <HorarioSemanal bloques={bloques} />
      </div>

      <div className={cn("overflow-x-auto rounded-xl ring-1 ring-foreground/10", vista !== "lista" && "hidden print:block")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Curso</TableHead>
              <TableHead>Sección</TableHead>
              <TableHead>Docente</TableHead>
              <TableHead>Sesiones, pabellón y aula</TableHead>
              <TableHead className="text-right">Créditos</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cursos.map((c) => (
              <TableRow key={c.idSeccion}>
                <TableCell className="whitespace-normal">
                  <span className="font-mono text-xs">{c.codigo}</span>
                  <span className="block">{c.nombre}</span>
                </TableCell>
                <TableCell className="font-medium">{c.seccion}</TableCell>
                <TableCell className="whitespace-normal">{c.docente}</TableCell>
                <TableCell className="whitespace-normal">
                  <ul className="grid gap-0.5 text-xs tabular-nums">
                    {ordenarSesiones(c.sesiones).map((s) => (
                      <li key={`${s.dia}-${s.inicio}`}>
                        {franjaTexto(s)} · {s.tipo === "TEORIA" ? "Teoría" : "Laboratorio"} ·{" "}
                        <strong>{s.aula ?? "Por asignar"}</strong>{s.pabellon && ` (Pabellón ${s.pabellon})`}
                      </li>
                    ))}
                  </ul>
                </TableCell>
                <TableCell className="text-right tabular-nums">{c.creditos}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
