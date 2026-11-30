"use client";

import { Eraser } from "lucide-react";
import { useRef, useState } from "react";
import { Formulario } from "@/components/formulario";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DIA_CORTO, DIA_LABEL, DIAS } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { guardarDisponibilidad } from "./actions";

const HORAS = Array.from({ length: 14 }, (_, i) => 8 + i); // 08:00 a 22:00

type Curso = { idCurso: number; codigoCurso: string; nombreCurso: string; cicloNivel: number };

export function DeclaracionForm({
  editable, horasContrato, celdasIniciales, asignadas, cursos, preferencias,
}: {
  editable: boolean;
  horasContrato: number;
  celdasIniciales: string[];
  asignadas: { celda: string; etiqueta: string }[];
  cursos: Curso[];
  preferencias: number[];
}) {
  const [celdas, setCeldas] = useState(() => new Set(celdasIniciales));
  const pintando = useRef<null | "agregar" | "quitar">(null);
  const ultima = useRef<{ d: number; h: number } | null>(null);
  const asignadaEn = new Map(asignadas.map((a) => [a.celda, a.etiqueta]));
  const horas = celdas.size;
  const cumple = horas >= horasContrato;

  const aplicar = (lista: string[], modo: "agregar" | "quitar") =>
    setCeldas((prev) => {
      const next = new Set(prev);
      for (const celda of lista) {
        if (modo === "quitar" && asignadaEn.has(celda)) continue;
        if (modo === "agregar") next.add(celda);
        else next.delete(celda);
      }
      return next;
    });

  /** Al arrastrar rápido el navegador puede saltarse celdas: se rellenan las intermedias de la misma fila o columna. */
  const tramo = (d: number, h: number): string[] => {
    const prev = ultima.current;
    ultima.current = { d, h };
    if (!prev) return [`${DIAS[d]}-${h}`];
    const lista: string[] = [];
    if (prev.d === d) for (let x = Math.min(prev.h, h); x <= Math.max(prev.h, h); x++) lista.push(`${DIAS[d]}-${x}`);
    else if (prev.h === h) for (let x = Math.min(prev.d, d); x <= Math.max(prev.d, d); x++) lista.push(`${DIAS[x]}-${h}`);
    else lista.push(`${DIAS[d]}-${h}`);
    return lista;
  };

  const grilla = (
    <div
      className="overflow-x-auto"
      onPointerUp={() => { pintando.current = null; ultima.current = null; }}
      onPointerLeave={() => { pintando.current = null; ultima.current = null; }}
    >
      <table className="w-full min-w-[520px] border-separate border-spacing-1 text-xs select-none">
        <thead>
          <tr>
            <th className="w-14" />
            {DIAS.map((d) => (
              <th key={d} className="font-medium text-muted-foreground">
                <span className="hidden sm:inline">{DIA_LABEL[d]}</span>
                <span className="sm:hidden">{DIA_CORTO[d]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HORAS.map((h) => (
            <tr key={h}>
              <th className="pr-1 text-right font-normal text-muted-foreground tabular-nums">
                {String(h).padStart(2, "0")}:00
              </th>
              {DIAS.map((d, di) => {
                const celda = `${d}-${h}`;
                const marcada = celdas.has(celda);
                const asignada = asignadaEn.get(celda);
                return (
                  <td key={celda} className="p-0">
                    <button
                      type="button"
                      disabled={!editable}
                      aria-pressed={marcada}
                      aria-label={`${DIA_LABEL[d]} ${h}:00 a ${h + 1}:00${asignada ? `, asignada a ${asignada}` : ""}`}
                      title={asignada ? `Asignada: ${asignada}` : undefined}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        // Sin captura implícita: así pointerenter llega a las demás celdas en pantallas táctiles.
                        (e.target as Element).releasePointerCapture?.(e.pointerId);
                        const modo = marcada ? "quitar" : "agregar";
                        pintando.current = modo;
                        ultima.current = null;
                        aplicar(tramo(di, h), modo);
                      }}
                      onPointerEnter={() => pintando.current && aplicar(tramo(di, h), pintando.current)}
                      onKeyDown={(e) => {
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault();
                          aplicar([celda], marcada ? "quitar" : "agregar");
                        }
                      }}
                      className={cn(
                        "flex h-7 w-full items-center justify-center truncate rounded-md border px-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        asignada
                          ? "border-primary bg-primary text-primary-foreground"
                          : marcada
                            ? "border-emerald-600/40 bg-emerald-500/25"
                            : "bg-background hover:bg-muted",
                        !editable && "cursor-default",
                      )}
                    >
                      {asignada && <span className="truncate text-[10px]">{asignada}</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const contenido = (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Franjas horarias disponibles</CardTitle>
          <CardDescription>
            Haz clic o arrastra sobre la grilla para marcar las horas en que puedes dictar. Las celdas en granate ya tienen una sección asignada.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={cn("text-sm font-medium", cumple ? "text-emerald-700" : "text-destructive")}>
              {horas} h marcadas · tu contrato exige al menos {horasContrato} h
            </p>
            {editable && (
              <Button type="button" variant="outline" size="sm" onClick={() => setCeldas(new Set(asignadas.map((a) => a.celda)))}>
                <Eraser /> Limpiar
              </Button>
            )}
          </div>
          {grilla}
          <input type="hidden" name="celdas" value={JSON.stringify([...celdas])} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cursos que prefieres dictar</CardTitle>
          <CardDescription>El Director de Departamento ve primero a los docentes afines a cada curso.</CardDescription>
        </CardHeader>
        <CardContent>
          <fieldset disabled={!editable} className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {cursos.map((c) => (
              <label key={c.idCurso} className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox" name="cursos" value={c.idCurso}
                  defaultChecked={preferencias.includes(c.idCurso)}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span><span className="font-mono text-xs">{c.codigoCurso}</span> {c.nombreCurso}</span>
              </label>
            ))}
          </fieldset>
        </CardContent>
      </Card>
    </div>
  );

  return editable ? (
    <Formulario accion={guardarDisponibilidad} textoEnviar="Registrar declaración">{contenido}</Formulario>
  ) : contenido;
}
