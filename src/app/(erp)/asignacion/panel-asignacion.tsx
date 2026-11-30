"use client";

import { LoaderCircle, Sparkles, Star, UserMinus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Confirmar } from "@/components/confirmar";
import { Sesiones } from "@/components/sesiones";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TipoSesion } from "@/generated/prisma/enums";
import type { Candidato } from "@/lib/asignacion";
import type { Franja } from "@/lib/horarios";
import { cn } from "@/lib/utils";
import { asignarAutomaticamente, asignarDocente, quitarDocente } from "./actions";

type Fila = {
  idSeccion: number;
  etiqueta: string;
  codigoCurso: string;
  nombreCurso: string;
  ciclo: number;
  vacantes: number;
  estado: string;
  sesiones: (Franja & { tipo: TipoSesion })[];
  horas: number;
  docente: { idDocente: number; nombre: string } | null;
  candidatos: Candidato[];
};

type ResumenDocente = {
  idDocente: number;
  nombre: string;
  maxHoras: number;
  horasDeclaradas: number;
  horasAsignadas: number;
  secciones: string[];
};

export function PanelAsignacion({ filas, docentes, editable }: { filas: Fila[]; docentes: ResumenDocente[]; editable: boolean }) {
  const [filtro, setFiltro] = useState<"pendientes" | "todas">("todas");
  const [ciclo, setCiclo] = useState("");
  const [abierta, setAbierta] = useState<number | null>(null);
  const seccion = filas.find((f) => f.idSeccion === abierta) ?? null;
  const pendientes = filas.filter((f) => !f.docente).length;

  const visibles = filas.filter((f) => (filtro === "todas" || !f.docente) && (!ciclo || String(f.ciclo) === ciclo));
  const ciclos = [...new Set(filas.map((f) => f.ciclo))];

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect aria-label="Mostrar" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} className="w-48">
          <option value="todas">Todas las secciones</option>
          <option value="pendientes">Solo sin docente</option>
        </NativeSelect>
        <NativeSelect aria-label="Ciclo" value={ciclo} onChange={(e) => setCiclo(e.target.value)} className="w-36">
          <option value="">Todos los ciclos</option>
          {ciclos.map((c) => <option key={c} value={c}>Ciclo {c}</option>)}
        </NativeSelect>
        {editable && pendientes > 0 && (
          <div className="ml-auto">
            <Confirmar
              boton={<Button><Sparkles /> Asignar automáticamente ({pendientes})</Button>}
              titulo="¿Asignar docentes a las secciones pendientes?"
              descripcion="Para cada sección sin docente se elige al docente afín menos cargado cuya disponibilidad cubra todas las sesiones, sin cruces y sin superar su tope contractual. Después puedes cambiar cualquier asignación."
              textoConfirmar="Asignar"
              accion={asignarAutomaticamente}
            />
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sección</TableHead>
              <TableHead>Franjas</TableHead>
              <TableHead>Docente titular</TableHead>
              <TableHead className="w-28"><span className="sr-only">Acción</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibles.map((f) => {
              const compatibles = f.candidatos.filter((c) => c.compatible).length;
              return (
                <TableRow key={f.idSeccion}>
                  <TableCell className="whitespace-normal">
                    <span className="font-medium">{f.etiqueta}</span>
                    <span className="block max-w-52 truncate text-xs text-muted-foreground">{f.nombreCurso}</span>
                  </TableCell>
                  <TableCell className="min-w-40 whitespace-normal"><Sesiones sesiones={f.sesiones} /></TableCell>
                  <TableCell className="whitespace-normal">
                    {f.docente ? (
                      <span className="text-sm">{f.docente.nombre}</span>
                    ) : (
                      <span className="grid gap-0.5">
                        <Badge variant="destructive" className="w-fit">Sin docente</Badge>
                        <span className="text-xs text-muted-foreground">{compatibles} candidatos compatibles</span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant={f.docente ? "outline" : "default"} size="sm" onClick={() => setAbierta(f.idSeccion)}>
                      {!editable ? "Ver" : f.docente ? "Cambiar" : "Asignar"}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {visibles.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  {filas.length === 0 ? "Aún no hay secciones: la Dirección de Escuela debe aprobar la oferta (P-01)." : "No hay secciones con esos filtros."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-2">
        <h2 className="text-lg font-semibold">Carga por docente</h2>
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Docente</TableHead>
                <TableHead className="w-[35%]">Horas asignadas / tope</TableHead>
                <TableHead className="text-right">Declaró</TableHead>
                <TableHead className="hidden xl:table-cell">Secciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {docentes.map((d) => (
                <TableRow key={d.idDocente}>
                  <TableCell className="font-medium">{d.nombre}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full", d.horasAsignadas >= d.maxHoras ? "bg-amber-500" : "bg-primary/70")}
                          style={{ width: `${Math.min(100, (d.horasAsignadas / d.maxHoras) * 100)}%` }}
                        />
                      </div>
                      <span className="w-14 text-right tabular-nums">{d.horasAsignadas}/{d.maxHoras}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {d.horasDeclaradas ? `${d.horasDeclaradas} h` : <Badge variant="outline">Pendiente</Badge>}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">{d.secciones.join(", ")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog open={seccion !== null} onOpenChange={(v) => !v && setAbierta(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          {seccion && <DetalleSeccion seccion={seccion} editable={editable} onListo={() => setAbierta(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetalleSeccion({ seccion, editable, onListo }: { seccion: Fila; editable: boolean; onListo: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const [enCurso, setEnCurso] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ejecutar = (id: number | null, accion: () => ReturnType<typeof asignarDocente>) => {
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
        <DialogTitle>{seccion.etiqueta} · {seccion.nombreCurso}</DialogTitle>
        <DialogDescription render={<div />}>
          <Sesiones sesiones={seccion.sesiones} className="mt-1" />
          <span className="mt-1 block">{seccion.horas} h semanales · {seccion.vacantes} vacantes</span>
        </DialogDescription>
      </DialogHeader>

      {seccion.docente && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
          <span>Titular actual: <strong>{seccion.docente.nombre}</strong></span>
          {editable && seccion.estado === "ASIGNADA" && (
            <Button variant="ghost" size="sm" disabled={pendiente} onClick={() => ejecutar(-1, () => quitarDocente(seccion.idSeccion))}>
              {pendiente && enCurso === -1 ? <LoaderCircle className="animate-spin" /> : <UserMinus />} Quitar
            </Button>
          )}
        </div>
      )}

      {error && <p role="alert" className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}

      <ul className="grid gap-2">
        {seccion.candidatos.map((c) => {
          const actual = c.idDocente === seccion.docente?.idDocente;
          return (
            <li
              key={c.idDocente}
              className={cn("flex items-start justify-between gap-3 rounded-lg border p-3", !c.compatible && "bg-muted/30")}
            >
              <div className="grid gap-1">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {c.nombre}
                  {c.preferido && <Badge variant="secondary"><Star /> Afín al curso</Badge>}
                  {actual && <Badge>Titular</Badge>}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">Carga: {c.horasAsignadas} de {c.maxHoras} h</span>
                {c.motivos.map((m) => <span key={m} className="text-xs text-destructive">{m}</span>)}
              </div>
              {editable && !actual && (
                <Button
                  size="sm" variant={c.compatible ? "default" : "outline"}
                  disabled={pendiente}
                  onClick={() => ejecutar(c.idDocente, () => asignarDocente(seccion.idSeccion, c.idDocente))}
                >
                  {pendiente && enCurso === c.idDocente && <LoaderCircle className="animate-spin" />}
                  Asignar
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
