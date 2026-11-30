"use client";

import { Building2, LoaderCircle, Sparkles, TriangleAlert, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Confirmar } from "@/components/confirmar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DiaSemana, EstadoOperativo, TipoAmbiente, TipoSesion } from "@/generated/prisma/enums";
import type { Resultado } from "@/lib/acciones";
import type { AulaCandidata } from "@/lib/aulas";
import { franjaTexto } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { asignarAula, asignarAulasAutomaticamente, liberarAula } from "./actions";

type SesionFila = {
  idHorario: number;
  dia: DiaSemana;
  inicio: number;
  fin: number;
  tipo: TipoSesion;
  aula: string | null;
  candidatas: AulaCandidata[];
  sugerencia: string | null;
};

type Fila = {
  idSeccion: number;
  etiqueta: string;
  nombreCurso: string;
  ciclo: number;
  docente: string;
  vacantes: number;
  estado: string;
  sesiones: SesionFila[];
};

type Uso = { idAula: number; nombre: string; aforo: number; tipo: TipoAmbiente; estado: EstadoOperativo; horas: number; porcentaje: number };

export function PanelProgramacion({ filas, uso, editable }: { filas: Fila[]; uso: Uso[]; editable: boolean }) {
  const [filtro, setFiltro] = useState<"todas" | "pendientes">("todas");
  const [ciclo, setCiclo] = useState("");
  const [abierta, setAbierta] = useState<{ fila: Fila; sesion: SesionFila } | null>(null);
  const pendientes = filas.flatMap((f) => f.sesiones).filter((s) => !s.aula).length;
  const ciclos = [...new Set(filas.map((f) => f.ciclo))];
  const visibles = filas.filter(
    (f) => (filtro === "todas" || f.sesiones.some((s) => !s.aula)) && (!ciclo || String(f.ciclo) === ciclo),
  );

  // Al refrescarse los datos, el diálogo muestra la versión actual de la sesión.
  const actual = abierta
    ? (() => {
        const fila = filas.find((f) => f.idSeccion === abierta.fila.idSeccion);
        const sesion = fila?.sesiones.find((s) => s.idHorario === abierta.sesion.idHorario);
        return fila && sesion ? { fila, sesion } : null;
      })()
    : null;

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect aria-label="Mostrar" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} className="w-52">
          <option value="todas">Todas las secciones</option>
          <option value="pendientes">Con sesiones sin aula</option>
        </NativeSelect>
        <NativeSelect aria-label="Ciclo" value={ciclo} onChange={(e) => setCiclo(e.target.value)} className="w-36">
          <option value="">Todos los ciclos</option>
          {ciclos.map((c) => <option key={c} value={c}>Ciclo {c}</option>)}
        </NativeSelect>
        {editable && pendientes > 0 && (
          <div className="ml-auto">
            <Confirmar
              boton={<Button><Sparkles /> Asignar aulas automáticamente ({pendientes})</Button>}
              titulo="¿Asignar aula a las sesiones pendientes?"
              descripcion="Cada sesión recibe el ambiente libre del tipo requerido con el menor aforo suficiente (VacantesTotales ≤ AforoAula), sin colisiones. Las secciones completas pasan a HABILITADA y se publican en la cartelera."
              textoConfirmar="Asignar"
              accion={asignarAulasAutomaticamente}
            />
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sección</TableHead>
              <TableHead>Sesiones y ambientes</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibles.map((f) => (
              <TableRow key={f.idSeccion}>
                <TableCell className="whitespace-normal align-top">
                  <span className="font-medium">{f.etiqueta}</span>
                  <span className="block max-w-56 truncate text-xs text-muted-foreground">{f.nombreCurso}</span>
                  <span className="block max-w-56 truncate text-xs text-muted-foreground">{f.docente} · {f.vacantes} vacantes</span>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <div className="grid gap-1.5">
                    {f.sesiones.map((s) => (
                      <div key={s.idHorario} className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="w-28 tabular-nums">{franjaTexto(s)}</span>
                        <Badge variant="outline" className="w-6 justify-center px-0">{s.tipo === "TEORIA" ? "T" : "L"}</Badge>
                        <button
                          type="button"
                          onClick={() => setAbierta({ fila: f, sesion: s })}
                          className={cn(
                            "flex items-center gap-1.5 rounded-md border px-2 py-1 text-left transition-colors hover:bg-muted",
                            !s.aula && "border-dashed border-destructive/50 text-destructive",
                          )}
                        >
                          <Building2 className="size-3.5" /> {s.aula ?? "Sin aula"}
                        </button>
                      </div>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="align-top">
                  <Badge variant={f.estado === "HABILITADA" ? "default" : "outline"}>{f.estado === "HABILITADA" ? "Habilitada" : "Asignada"}</Badge>
                </TableCell>
              </TableRow>
            ))}
            {visibles.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                  {filas.length === 0 ? "No hay secciones con docente asignado (M2)." : "No hay secciones con esos filtros."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-2">
        <h2 className="text-lg font-semibold">Uso de ambientes</h2>
        <p className="text-sm text-muted-foreground">Horas reservadas por semana sobre una jornada de 84 h (08:00 a 22:00, lunes a sábado).</p>
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ambiente</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Aforo</TableHead>
                <TableHead className="w-[40%]">Ocupación semanal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {uso.map((a) => (
                <TableRow key={a.idAula} className={cn(a.estado !== "HABILITADO" && "text-muted-foreground")}>
                  <TableCell className="font-medium">
                    {a.nombre} {a.estado !== "HABILITADO" && <Badge variant="destructive" className="ml-1">Mantenimiento</Badge>}
                  </TableCell>
                  <TableCell>{a.tipo === "TEORIA" ? "Teoría" : "Laboratorio"}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.aforo}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, a.porcentaje)}%` }} />
                      </div>
                      <span className="w-20 text-right tabular-nums">{a.horas} h · {a.porcentaje}%</span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog open={actual !== null} onOpenChange={(v) => !v && setAbierta(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          {actual && <ElegirAula fila={actual.fila} sesion={actual.sesion} editable={editable} onListo={() => setAbierta(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ElegirAula({ fila, sesion, editable, onListo }: { fila: Fila; sesion: SesionFila; editable: boolean; onListo: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const [enCurso, setEnCurso] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ejecutar = (id: number, accion: () => Promise<Resultado>) => {
    setError(null);
    setEnCurso(id);
    iniciar(async () => {
      const r = await accion();
      if (r?.ok) {
        toast.success(r.mensaje);
        onListo();
      } else if (r) {
        setError(r.error);
      }
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{fila.etiqueta} · {franjaTexto(sesion)}</DialogTitle>
        <DialogDescription>
          Sesión de {sesion.tipo === "TEORIA" ? "teoría" : "laboratorio"} · {fila.vacantes} vacantes · {fila.docente}
        </DialogDescription>
      </DialogHeader>

      {sesion.aula && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
          <span>Ambiente reservado: <strong>{sesion.aula}</strong></span>
          {editable && (
            <Button variant="ghost" size="sm" disabled={pendiente} onClick={() => ejecutar(-1, () => liberarAula(sesion.idHorario))}>
              {pendiente && enCurso === -1 ? <LoaderCircle className="animate-spin" /> : <X />} Liberar
            </Button>
          )}
        </div>
      )}

      {sesion.sugerencia && !sesion.aula && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" /> CU-INF-02 FA-1: {sesion.sugerencia}
        </p>
      )}
      {error && <p role="alert" className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}

      <ul className="grid gap-2">
        {sesion.candidatas.map((c) => {
          const actualAula = c.nombre === sesion.aula;
          return (
            <li key={c.idAula} className={cn("flex items-start justify-between gap-3 rounded-lg border p-3", !c.apta && !actualAula && "bg-muted/30")}>
              <div className="grid gap-0.5">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {c.nombre} {actualAula && <Badge>Reservada</Badge>}
                  {c.afin && <Badge variant="secondary">Laboratorio de la especialidad</Badge>}
                </span>
                <span className="text-xs text-muted-foreground">Aforo {c.aforo}</span>
                {!actualAula && c.motivos.map((m) => <span key={m} className="text-xs text-destructive">{m}</span>)}
              </div>
              {editable && !actualAula && (
                <Button
                  size="sm" variant={c.apta ? "default" : "outline"} disabled={pendiente}
                  onClick={() => ejecutar(c.idAula, () => asignarAula(sesion.idHorario, c.idAula))}
                >
                  {pendiente && enCurso === c.idAula && <LoaderCircle className="animate-spin" />}
                  Reservar
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
