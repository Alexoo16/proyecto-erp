"use client";

import { ArrowLeftRight, LoaderCircle, MinusCircle, Plus, Printer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Confirmar } from "@/components/confirmar";
import { type Bloque, HorarioSemanal } from "@/components/horario-semanal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DiaSemana, EstadoDetalle, TipoSesion } from "@/generated/prisma/enums";
import type { Resultado } from "@/lib/acciones";
import { fechaHora, franjaTexto } from "@/lib/formato";
import { solapa } from "@/lib/horarios";
import { cn } from "@/lib/utils";
import { cambiar, incorporar, retirar } from "./actions";

type Sesion = { dia: DiaSemana; inicio: number; fin: number; tipo: TipoSesion; aula: string | null };
type Opcion = { idSeccion: number; codigo: string; docente: string; libres: number; sesiones: Sesion[] };
type CursoActual = {
  idDetalle: number; idCurso: number; codigo: string; nombre: string; creditos: number; estado: EstadoDetalle;
  seccion: Opcion; alternativas: Opcion[];
};
type CursoNuevo = { idCurso: number; codigo: string; nombre: string; ciclo: number; creditos: number; secciones: Opcion[] };
type Movimiento = { idDetalle: number; fecha: string; estado: EstadoDetalle; seccion: string; origen: string | null };

const MOVIMIENTO: Record<EstadoDetalle, string> = {
  MATRICULADO: "Matrícula regular",
  CAMBIO_SECCION: "Dejó la sección (cambio)",
  RETIRADO: "Retiro",
  INCORPORADO: "Alta",
};

export function PanelRectificacion({
  abierta, cursos, nuevos, movimientos, creditosMinimos, creditosMaximos,
}: {
  abierta: boolean;
  cursos: CursoActual[];
  nuevos: CursoNuevo[];
  movimientos: Movimiento[];
  creditosMinimos: number;
  creditosMaximos: number;
}) {
  const router = useRouter();
  const [cambiando, setCambiando] = useState<number | null>(null); // idDetalle
  const [incorporando, setIncorporando] = useState(false);
  const creditos = cursos.reduce((c, x) => c + x.creditos, 0);

  useEffect(() => {
    if (!abierta) return;
    const id = setInterval(() => router.refresh(), 20_000); // vacantes liberadas por otros alumnos
    return () => clearInterval(id);
  }, [abierta, router]);

  /** Cruce de una opción con los cursos actuales (excepto el curso que se reemplaza). */
  const cruce = (op: Opcion, excepto?: number) => {
    for (const c of cursos) {
      if (c.idDetalle === excepto) continue;
      for (const s of op.sesiones) {
        const x = c.seccion.sesiones.find((y) => solapa(s, y));
        if (x) return `Cruce con ${c.codigo} ${c.seccion.codigo} (${franjaTexto(x)})`;
      }
    }
    return null;
  };

  const bloques: Bloque[] = cursos.flatMap((c, i) =>
    c.seccion.sesiones.map((s) => ({
      clave: `${c.idDetalle}-${s.dia}-${s.inicio}`, dia: s.dia, inicio: s.inicio, fin: s.fin, color: i,
      titulo: `${c.codigo} ${c.seccion.codigo}`, lugar: s.aula ?? undefined,
    })),
  );
  const actual = cursos.find((c) => c.idDetalle === cambiando) ?? null;

  return (
    <div className="grid grid-cols-1 gap-6">
      <Card size="sm">
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid gap-1">
            <span className="text-sm text-muted-foreground">Créditos actuales</span>
            <span className="text-2xl font-semibold tabular-nums">
              {creditos} <span className="text-sm font-normal text-muted-foreground">· permitido {creditosMinimos} a {creditosMaximos}</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {abierta && <Button onClick={() => setIncorporando(true)}><Plus /> Incorporar asignatura</Button>}
            <Link href="/mi-horario" className={buttonVariants({ variant: "outline" })}><Printer /> Constancia y horario</Link>
          </div>
        </CardContent>
      </Card>

      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Asignatura</TableHead>
              <TableHead>Sección y horario</TableHead>
              <TableHead className="w-56"><span className="sr-only">Acciones</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cursos.map((c) => {
              const quedarian = creditos - c.creditos;
              return (
                <TableRow key={c.idDetalle}>
                  <TableCell className="whitespace-normal align-top">
                    <span className="font-mono text-xs">{c.codigo}</span>
                    <span className="block">{c.nombre}</span>
                    <span className="text-xs text-muted-foreground">
                      {c.creditos} créditos {c.estado === "INCORPORADO" && <Badge variant="secondary" className="ml-1">Rectificación</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal align-top">
                    <span className="font-medium">{c.seccion.codigo}</span> · <span className="text-xs text-muted-foreground">{c.seccion.docente}</span>
                    <ul className="mt-0.5 grid gap-0.5 text-xs tabular-nums">
                      {c.seccion.sesiones.map((s) => (
                        <li key={`${s.dia}-${s.inicio}`}>{franjaTexto(s)} {s.tipo === "TEORIA" ? "T" : "L"} · {s.aula}</li>
                      ))}
                    </ul>
                  </TableCell>
                  <TableCell className="align-top">
                    {abierta && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button size="sm" variant="outline" disabled={c.alternativas.length === 0} onClick={() => setCambiando(c.idDetalle)}>
                          <ArrowLeftRight /> Cambiar sección
                        </Button>
                        <Confirmar
                          boton={<Button size="sm" variant="ghost" className="text-destructive"><MinusCircle /> Retirar</Button>}
                          titulo={`¿Retirar ${c.codigo} ${c.nombre}?`}
                          descripcion={
                            quedarian < creditosMinimos
                              ? `Quedarías con ${quedarian} créditos, por debajo del mínimo de ${creditosMinimos} para conservar la condición regular (RN-06). El sistema rechazará el retiro.`
                              : `Quedarás con ${quedarian} créditos. Tu vacante en ${c.seccion.codigo} volverá de inmediato a la bolsa pública. El retiro queda registrado como baja lógica.`
                          }
                          textoConfirmar="Retirar" destructivo
                          accion={() => retirar(c.idDetalle)}
                        />
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {cursos.length === 0 && (
              <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">No tienes asignaturas activas.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0">
          <CardHeader><CardTitle>Horario resultante</CardTitle></CardHeader>
          <CardContent><HorarioSemanal bloques={bloques} compacto /></CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Movimientos</CardTitle>
            <CardDescription>Cada cambio queda con fecha y hora (RN-07).</CardDescription>
          </CardHeader>
          <CardContent>
            {movimientos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no hiciste cambios.</p>
            ) : (
              <ol className="grid gap-2 text-sm">
                {movimientos.map((m) => (
                  <li key={m.idDetalle} className="grid">
                    <span className="font-medium">{MOVIMIENTO[m.estado]}: {m.seccion}{m.origen ? ` (desde ${m.origen})` : ""}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{fechaHora(new Date(m.fecha))}</span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={actual !== null} onOpenChange={(v) => !v && setCambiando(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          {actual && (
            <ListaOpciones
              titulo={`Cambiar ${actual.codigo} ${actual.seccion.codigo}`}
              descripcion="Elige una sección paralela. Si te trasladas, tu vacante actual se libera al instante (CU-ACA-02.1)."
              opciones={actual.alternativas.map((o) => ({ op: o, nota: cruce(o, actual.idDetalle) }))}
              textoBoton={(o) => `Cambiar a ${o.codigo}`}
              accion={(o) => cambiar(actual.idDetalle, o.idSeccion)}
              onListo={() => setCambiando(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={incorporando} onOpenChange={setIncorporando}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <ListaOpciones
            titulo="Incorporar asignatura"
            descripcion={`Cursos cuyos prerrequisitos aprobaste y que aún no llevas. Tienes ${creditos} de ${creditosMaximos} créditos.`}
            grupos={nuevos.map((c) => ({
              titulo: `${c.codigo} ${c.nombre} · ${c.creditos} créditos`,
              opciones: c.secciones.map((o) => ({
                op: o,
                nota: cruce(o) ?? (creditos + c.creditos > creditosMaximos ? `Superarías el máximo (${creditos + c.creditos} créditos)` : null),
              })),
            }))}
            textoBoton={(o) => `Incorporarme a ${o.codigo}`}
            accion={(o) => incorporar(o.idSeccion)}
            onListo={() => setIncorporando(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ListaOpciones({
  titulo, descripcion, opciones, grupos, textoBoton, accion, onListo,
}: {
  titulo: string;
  descripcion: string;
  opciones?: { op: Opcion; nota: string | null }[];
  grupos?: { titulo: string; opciones: { op: Opcion; nota: string | null }[] }[];
  textoBoton: (o: Opcion) => string;
  accion: (o: Opcion) => Promise<Resultado>;
  onListo: () => void;
}) {
  const [pendiente, iniciar] = useTransition();
  const [enCurso, setEnCurso] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ejecutar = (o: Opcion) => {
    setError(null);
    setEnCurso(o.idSeccion);
    iniciar(async () => {
      const r = await accion(o);
      if (r?.ok) {
        toast.success(r.mensaje);
        onListo();
      } else if (r) {
        setError(r.error);
      }
    });
  };

  const fila = ({ op, nota }: { op: Opcion; nota: string | null }) => (
    <li key={op.idSeccion} className={cn("flex items-start justify-between gap-3 rounded-lg border p-3", (nota || op.libres <= 0) && "bg-muted/30")}>
      <div className="grid gap-0.5 text-sm">
        <span className="font-medium">{op.codigo} · <span className="font-normal text-muted-foreground">{op.docente}</span></span>
        <ul className="grid gap-0.5 text-xs tabular-nums">
          {op.sesiones.map((s) => <li key={`${s.dia}-${s.inicio}`}>{franjaTexto(s)} {s.tipo === "TEORIA" ? "T" : "L"} · {s.aula}</li>)}
        </ul>
        <span className={cn("text-xs", op.libres <= 0 ? "text-destructive" : "text-muted-foreground")}>
          {op.libres <= 0 ? "Sin vacantes" : `${op.libres} vacantes libres`}
        </span>
        {nota && <span className="text-xs text-destructive">{nota}</span>}
      </div>
      <Button size="sm" variant={nota || op.libres <= 0 ? "outline" : "default"} disabled={pendiente} onClick={() => ejecutar(op)}>
        {pendiente && enCurso === op.idSeccion && <LoaderCircle className="animate-spin" />}
        {textoBoton(op)}
      </Button>
    </li>
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>{descripcion}</DialogDescription>
      </DialogHeader>
      {error && <p role="alert" className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
      {opciones && <ul className="grid gap-2">{opciones.map(fila)}</ul>}
      {grupos && (
        grupos.length === 0
          ? <p className="text-sm text-muted-foreground">No hay otras asignaturas disponibles para incorporar.</p>
          : grupos.map((g) => (
              <div key={g.titulo} className="grid gap-2">
                <p className="text-sm font-medium">{g.titulo}</p>
                <ul className="grid gap-2">{g.opciones.map(fila)}</ul>
              </div>
            ))
      )}
    </>
  );
}
