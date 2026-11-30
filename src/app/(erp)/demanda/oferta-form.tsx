"use client";

import { Lock } from "lucide-react";
import { useState } from "react";
import { Formulario } from "@/components/formulario";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { aprobarOferta } from "./actions";

type Fila = {
  idCurso: number;
  codigoCurso: string;
  nombreCurso: string;
  cicloNivel: number;
  horasTeoria: number;
  horasLab: number;
  aptos: number;
  repitentes: number;
  sugeridas: number;
  actuales: number;
};

export function OfertaForm({
  filas, ratio, capacidadDocente, hayOferta, bloqueo,
}: {
  filas: Fila[];
  ratio: number;
  capacidadDocente: number;
  hayOferta: boolean;
  bloqueo: string | null;
}) {
  const [n, setN] = useState<Record<number, number>>(() => Object.fromEntries(filas.map((f) => [f.idCurso, f.actuales])));
  const maxAptos = Math.max(1, ...filas.map((f) => f.aptos));
  const totalSecciones = filas.reduce((s, f) => s + (n[f.idCurso] ?? 0), 0);
  const totalHoras = filas.reduce((s, f) => s + (n[f.idCurso] ?? 0) * (f.horasTeoria + f.horasLab), 0);
  const ciclos = [...new Set(filas.map((f) => f.cicloNivel))];

  const tabla = (
    <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Curso</TableHead>
            <TableHead className="w-[30%]">Alumnos aptos</TableHead>
            <TableHead className="text-right">Repitentes</TableHead>
            <TableHead className="text-right">Sugeridas</TableHead>
            <TableHead className="w-28 text-right">Secciones</TableHead>
            <TableHead className="text-right">Vacantes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ciclos.map((ciclo) => [
            <TableRow key={`c${ciclo}`} className="bg-muted/40 hover:bg-muted/40">
              <TableCell colSpan={6} className="py-1.5 text-xs font-medium text-muted-foreground">Ciclo {ciclo}</TableCell>
            </TableRow>,
            ...filas.filter((f) => f.cicloNivel === ciclo).map((f) => (
              <TableRow key={f.idCurso}>
                <TableCell>
                  <span className="font-mono text-xs">{f.codigoCurso}</span>
                  <span className="block max-w-56 truncate text-sm">{f.nombreCurso}</span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary/70" style={{ width: `${(f.aptos / maxAptos) * 100}%` }} />
                    </div>
                    <span className="w-8 text-right tabular-nums">{f.aptos}</span>
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{f.repitentes}</TableCell>
                <TableCell className="text-right tabular-nums">{f.sugeridas}</TableCell>
                <TableCell className="text-right">
                  <Input
                    type="number" min={0} max={6} name={`secciones-${f.idCurso}`} aria-label={`Secciones de ${f.codigoCurso}`}
                    value={n[f.idCurso] ?? 0} disabled={!!bloqueo}
                    onChange={(e) => setN((prev) => ({ ...prev, [f.idCurso]: Math.max(0, Number(e.target.value) || 0) }))}
                    className="ml-auto w-16 text-right tabular-nums"
                  />
                </TableCell>
                <TableCell className="text-right tabular-nums">{(n[f.idCurso] ?? 0) * ratio}</TableCell>
              </TableRow>
            )),
          ])}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={4}>
              Total · {totalHoras} horas lectivas semanales de {capacidadDocente} disponibles en la plana docente
            </TableCell>
            <TableCell className="text-right tabular-nums">{totalSecciones}</TableCell>
            <TableCell className="text-right tabular-nums">{totalSecciones * ratio}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Oferta del periodo</h2>
        <p className="text-sm text-muted-foreground">
          Apto = no aprobó el curso y aprobó todos sus prerrequisitos (RN-01). Sugeridas = aptos ÷ {ratio} alumnos por sección, redondeado hacia arriba.
        </p>
      </div>

      {bloqueo ? (
        <>
          {tabla}
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock className="size-4" /> {bloqueo}</p>
        </>
      ) : (
        <Formulario
          accion={aprobarOferta}
          textoEnviar={hayOferta ? "Regenerar oferta y secciones" : "Aprobar oferta y generar secciones"}
        >
          {tabla}
        </Formulario>
      )}
    </div>
  );
}
