"use client";

import { LoaderCircle, RotateCcw, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { type Bloque, HorarioSemanal } from "@/components/horario-semanal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DiaSemana, TipoSesion } from "@/generated/prisma/enums";
import { franjaTexto } from "@/lib/formato";
import { solapa } from "@/lib/horarios";
import { cn } from "@/lib/utils";
import { matricularme } from "./actions";

type SesionOferta = { dia: DiaSemana; inicio: number; fin: number; tipo: TipoSesion; aula: string | null };
type SeccionOferta = { idSeccion: number; codigo: string; docente: string; libres: number; totales: number; sesiones: SesionOferta[] };
type CursoOferta = {
  idCurso: number; codigo: string; nombre: string; ciclo: number; creditos: number; repitente: boolean;
  secciones: SeccionOferta[];
};

const REFRESCO_MS = 20_000;

export function Carrito({
  cursos, abierta, creditosMinimos, creditosMaximos,
}: {
  cursos: CursoOferta[];
  abierta: boolean;
  creditosMinimos: number;
  creditosMaximos: number;
}) {
  const router = useRouter();
  const [eleccion, setEleccion] = useState<Record<number, number>>({}); // idCurso → idSeccion
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  // Las vacantes cambian mientras otros se matriculan: se refrescan sin perder la selección.
  useEffect(() => {
    const id = setInterval(() => router.refresh(), REFRESCO_MS);
    return () => clearInterval(id);
  }, [router]);

  const elegidas = useMemo(
    () =>
      cursos.flatMap((c) => {
        const s = c.secciones.find((x) => x.idSeccion === eleccion[c.idCurso]);
        return s ? [{ curso: c, seccion: s }] : [];
      }),
    [cursos, eleccion],
  );

  /** Primer choque de una sección con las elegidas de otros cursos. */
  const cruceDe = (idCurso: number, s: SeccionOferta) => {
    for (const e of elegidas) {
      if (e.curso.idCurso === idCurso) continue;
      for (const a of s.sesiones) {
        const b = e.seccion.sesiones.find((x) => solapa(a, x));
        if (b) return `Cruce con ${e.curso.codigo} ${e.seccion.codigo} (${franjaTexto(b)})`;
      }
    }
    return null;
  };

  const creditos = elegidas.reduce((c, e) => c + e.curso.creditos, 0);
  const cruces = elegidas.map((e) => ({ ...e, cruce: cruceDe(e.curso.idCurso, e.seccion) })).filter((e) => e.cruce);
  const sinCupo = elegidas.filter((e) => e.seccion.libres <= 0);
  const excede = creditos > creditosMaximos;
  const puedeConfirmar = abierta && elegidas.length > 0 && cruces.length === 0 && !excede && sinCupo.length === 0;

  const bloques: Bloque[] = elegidas.flatMap((e, i) =>
    e.seccion.sesiones.map((s) => ({
      clave: `${e.seccion.idSeccion}-${s.dia}-${s.inicio}`,
      dia: s.dia, inicio: s.inicio, fin: s.fin, color: i,
      titulo: `${e.curso.codigo} ${e.seccion.codigo}`,
      conflicto: elegidas.some((o) => o !== e && o.seccion.sesiones.some((x) => solapa(x, s))),
    })),
  );

  const confirmar = () => {
    setError(null);
    iniciar(async () => {
      const r = await matricularme(elegidas.map((e) => e.seccion.idSeccion));
      if (r?.ok) {
        toast.success(r.mensaje);
        router.push("/mi-horario");
      } else if (r) {
        setError(r.error);
      }
    });
  };

  const ciclos = [...new Set(cursos.map((c) => c.ciclo))];

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid grid-cols-1 gap-5">
        {cursos.length === 0 && (
          <p className="rounded-xl border border-dashed px-4 py-10 text-center text-muted-foreground">
            No hay secciones habilitadas para los cursos que puedes llevar.
          </p>
        )}
        {ciclos.map((ciclo) => (
          <section key={ciclo} className="grid gap-3">
            <h2 className="text-sm font-semibold text-muted-foreground">Ciclo {ciclo}</h2>
            {cursos.filter((c) => c.ciclo === ciclo).map((c) => (
              <Card key={c.idCurso} size="sm">
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono">{c.codigo}</span> {c.nombre}
                    <Badge variant="outline">{c.creditos} créditos</Badge>
                    {c.repitente && <Badge variant="secondary">Lo llevas de nuevo</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2">
                  {c.secciones.map((s) => {
                    const elegida = eleccion[c.idCurso] === s.idSeccion;
                    const cruce = cruceDe(c.idCurso, s);
                    const llena = s.libres <= 0;
                    return (
                      <label
                        key={s.idSeccion}
                        className={cn(
                          "grid cursor-pointer gap-1 rounded-lg border p-2.5 text-sm transition-colors sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-3",
                          elegida ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                          llena && "cursor-not-allowed opacity-50",
                          elegida && cruce && "border-destructive bg-destructive/5",
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={elegida}
                            disabled={llena && !elegida}
                            onChange={() =>
                              setEleccion((prev) => {
                                const next = { ...prev };
                                if (elegida) delete next[c.idCurso];
                                else next[c.idCurso] = s.idSeccion;
                                return next;
                              })
                            }
                          />
                          <span className="font-semibold">{s.codigo}</span>
                        </span>
                        <span className="grid gap-0.5">
                          <span className="text-xs text-muted-foreground">{s.docente}</span>
                          <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs tabular-nums">
                            {s.sesiones.map((x) => (
                              <span key={`${x.dia}-${x.inicio}`}>
                                {franjaTexto(x)} {x.tipo === "TEORIA" ? "T" : "L"}
                                {x.aula && <span className="text-muted-foreground"> · {x.aula}</span>}
                              </span>
                            ))}
                          </span>
                          {cruce && !elegida && <span className="text-xs text-amber-700">{cruce}</span>}
                          {cruce && elegida && <span className="text-xs text-destructive">{cruce}</span>}
                        </span>
                        <span className={cn("text-xs tabular-nums", llena ? "text-destructive" : "text-muted-foreground")}>
                          {llena ? "Sin vacantes" : `${s.libres} de ${s.totales} libres`}
                        </span>
                      </label>
                    );
                  })}
                </CardContent>
              </Card>
            ))}
          </section>
        ))}
      </div>

      <Card className="xl:sticky xl:top-4">
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            Tu selección
            {elegidas.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setEleccion({})}><RotateCcw /> Vaciar</Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-1">
            <div className="flex items-baseline justify-between text-sm">
              <span>Créditos</span>
              <span className={cn("font-semibold tabular-nums", excede && "text-destructive")}>{creditos} / {creditosMaximos}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full", excede ? "bg-destructive" : "bg-primary/70")}
                style={{ width: `${Math.min(100, (creditos / creditosMaximos) * 100)}%` }}
              />
            </div>
            {creditos > 0 && creditos < creditosMinimos && (
              <p className="text-xs text-muted-foreground">Con menos de {creditosMinimos} créditos no conservas la condición de alumno regular.</p>
            )}
          </div>

          {elegidas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Marca una sección por curso para armar tu horario.</p>
          ) : (
            <ul className="grid gap-1 text-sm">
              {elegidas.map((e) => (
                <li key={e.seccion.idSeccion} className="flex justify-between gap-2">
                  <span className="truncate"><span className="font-mono text-xs">{e.curso.codigo} {e.seccion.codigo}</span> {e.curso.nombre}</span>
                  <span className="tabular-nums text-muted-foreground">{e.curso.creditos}</span>
                </li>
              ))}
            </ul>
          )}

          {(cruces.length > 0 || excede || sinCupo.length > 0) && (
            <div className="grid gap-1 rounded-lg bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {cruces.length > 0 && <p className="flex gap-1.5"><TriangleAlert className="size-3.5 shrink-0" /> RN-04 · FA-1: hay cruces de horario; cambia una de las secciones.</p>}
              {excede && <p className="flex gap-1.5"><TriangleAlert className="size-3.5 shrink-0" /> RN-06 · FA-3: superas el máximo de {creditosMaximos} créditos.</p>}
              {sinCupo.map((e) => <p key={e.seccion.idSeccion} className="flex gap-1.5"><TriangleAlert className="size-3.5 shrink-0" /> {e.curso.codigo} {e.seccion.codigo} se quedó sin vacantes.</p>)}
            </div>
          )}

          {elegidas.length > 0 && <HorarioSemanal bloques={bloques} compacto />}

          {error && <p role="alert" className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}

          <Button size="lg" disabled={!puedeConfirmar || pendiente} onClick={confirmar}>
            {pendiente && <LoaderCircle className="animate-spin" />}
            {abierta ? "Confirmar matrícula" : "Matrícula cerrada"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
