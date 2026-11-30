import type { Metadata } from "next";
import { Encabezado } from "@/components/encabezado";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { FASES, indiceFase } from "@/lib/fases";
import { fechaCorta, fechaInput } from "@/lib/formato";
import { FASE_LABEL } from "@/lib/navegacion";
import { requisitosParaFase } from "@/lib/requisitos-fase";
import { ControlFase, FormParametros } from "./controles";

export const metadata: Metadata = { title: "Periodo y calendario" };

export default async function PeriodoPage() {
  await requireUsuario("/admin/periodo");
  const periodo = await getPeriodoActual();
  const periodos = await db.periodoAcademico.findMany({
    orderBy: { fechaInicio: "desc" },
    include: { _count: { select: { secciones: true, historial: true, matriculas: true } } },
  });

  if (!periodo) {
    return <p className="text-muted-foreground">No hay un periodo vigente.</p>;
  }

  const i = indiceFase(periodo.fase);
  const anterior = FASES[i - 1];
  const siguiente = FASES[i + 1];
  const requisitos = siguiente ? await requisitosParaFase(periodo.idPeriodo, siguiente.fase) : [];

  return (
    <div className="mx-auto grid grid-cols-1 max-w-5xl gap-6">
      <Encabezado ruta="/admin/periodo" />

      <Card>
        <CardHeader>
          <CardDescription>Periodo vigente</CardDescription>
          <CardTitle className="text-xl">{periodo.codigo}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6">
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {FASES.map((f, k) => (
              <li
                key={f.fase}
                aria-current={k === i ? "step" : undefined}
                className={
                  k === i
                    ? "rounded-lg border border-primary bg-primary/5 p-2.5"
                    : k < i
                      ? "rounded-lg border bg-muted/60 p-2.5 text-muted-foreground"
                      : "rounded-lg border border-dashed p-2.5 text-muted-foreground"
                }
              >
                <span className="block font-mono text-[11px]">{k + 1} · {f.macroproceso}</span>
                <span className={k === i ? "text-sm font-medium text-foreground" : "text-sm"}>{f.label}</span>
              </li>
            ))}
          </ol>

          <div className="grid gap-1 rounded-lg bg-muted/50 p-4">
            <p className="text-sm font-medium">{FASES[i].label} · {FASES[i].quien}</p>
            <p className="text-sm text-muted-foreground">{FASES[i].descripcion}</p>
          </div>

          <ControlFase
            anterior={anterior ? { fase: anterior.fase, label: anterior.label } : null}
            siguiente={siguiente ? { fase: siguiente.fase, label: siguiente.label } : null}
            requisitos={requisitos}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Parámetros del periodo</CardTitle>
          <CardDescription>
            Rigen la matrícula (RN-06: créditos mínimos y máximos) y la proyección de demanda (alumnos por sección).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormParametros
            valores={{
              fechaInicio: fechaInput(periodo.fechaInicio),
              fechaFin: fechaInput(periodo.fechaFin),
              creditosMinimos: periodo.creditosMinimos,
              creditosMaximos: periodo.creditosMaximos,
              alumnosPorSeccion: periodo.alumnosPorSeccion,
            }}
          />
        </CardContent>
      </Card>

      <div className="grid gap-2">
        <h2 className="text-lg font-semibold">Historial de periodos</h2>
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Periodo</TableHead>
                <TableHead>Clases</TableHead>
                <TableHead>Fase</TableHead>
                <TableHead className="text-right">Secciones</TableHead>
                <TableHead className="text-right">Notas registradas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {periodos.map((p) => (
                <TableRow key={p.idPeriodo}>
                  <TableCell className="font-medium">
                    {p.codigo} {p.esActual && <Badge className="ml-1">Vigente</Badge>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{fechaCorta(p.fechaInicio)} – {fechaCorta(p.fechaFin)}</TableCell>
                  <TableCell><Badge variant={p.esActual ? "secondary" : "outline"}>{FASE_LABEL[p.fase]}</Badge></TableCell>
                  <TableCell className="text-right tabular-nums">{p._count.secciones}</TableCell>
                  <TableCell className="text-right tabular-nums">{p._count.historial}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
