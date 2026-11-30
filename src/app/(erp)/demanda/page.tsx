import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { Encabezado } from "@/components/encabezado";
import { Sesiones } from "@/components/sesiones";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { proyectarDemanda, seccionesSugeridas } from "@/lib/demanda";
import { FASE_LABEL } from "@/lib/navegacion";
import { OfertaForm } from "./oferta-form";

export const metadata: Metadata = { title: "Proyección de demanda" };

export default async function DemandaPage() {
  await requireUsuario("/demanda");
  const [periodo, plan] = await Promise.all([
    getPeriodoActual(),
    db.planEstudio.findFirst({ where: { estado: "ACTIVO" } }),
  ]);
  if (!periodo || !plan) return <p className="text-muted-foreground">Falta un periodo vigente o un plan activo.</p>;

  const [demanda, estudiantes, abiertos, secciones, capacidadDocente] = await Promise.all([
    proyectarDemanda(db, plan.idPlan),
    db.estudiante.count({ where: { idPlan: plan.idPlan } }),
    db.periodoAcademico.count({ where: { esActual: false, fase: { not: "CERRADO" } } }),
    db.seccion.findMany({
      where: { idPeriodo: periodo.idPeriodo },
      orderBy: [{ curso: { cicloNivel: "asc" } }, { curso: { codigoCurso: "asc" } }, { codigoSeccion: "asc" }],
      include: {
        curso: { select: { idCurso: true, codigoCurso: true, nombreCurso: true } },
        horarios: true,
      },
    }),
    db.docente.aggregate({ _sum: { maxHorasLectivas: true } }),
  ]);

  const ratio = periodo.alumnosPorSeccion;
  const aprobadas = new Map<number, number>();
  for (const s of secciones) aprobadas.set(s.curso.idCurso, (aprobadas.get(s.curso.idCurso) ?? 0) + 1);
  const hayOferta = secciones.length > 0;
  const bloqueada = periodo.fase !== "PLANIFICACION" || secciones.some((s) => s.estado !== "PROPUESTA");

  const filas = demanda.map((d) => ({
    ...d,
    sugeridas: seccionesSugeridas(d.aptos, ratio),
    actuales: hayOferta ? (aprobadas.get(d.idCurso) ?? 0) : seccionesSugeridas(d.aptos, ratio),
  }));

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <Encabezado ruta="/demanda" />

      {abiertos > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          CU-INF-01 FA-1: hay {abiertos} periodo(s) anteriores sin cerrar; la proyección usa datos preliminares.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Indicador valor={estudiantes} etiqueta="Estudiantes del plan evaluados" />
        <Indicador valor={demanda.filter((d) => d.aptos > 0).length} etiqueta="Cursos con demanda" />
        <Indicador valor={demanda.reduce((s, d) => s + d.repitentes, 0)} etiqueta="Alumnos repitentes" />
        <Indicador valor={capacidadDocente._sum.maxHorasLectivas ?? 0} etiqueta="Horas lectivas de la plana docente" />
      </div>

      <OfertaForm
        filas={filas}
        ratio={ratio}
        capacidadDocente={capacidadDocente._sum.maxHorasLectivas ?? 0}
        hayOferta={hayOferta}
        bloqueo={
          periodo.fase !== "PLANIFICACION"
            ? `La oferta se aprueba en «Planificación»; el periodo está en «${FASE_LABEL[periodo.fase]}».`
            : bloqueada
              ? "Hay secciones con docente asignado; la oferta ya no se puede regenerar."
              : null
        }
      />

      {hayOferta && (
        <div className="grid gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Secciones generadas ({secciones.length})</h2>
            <p className="text-sm text-muted-foreground">
              Franjas propuestas sin cruces dentro de cada ciclo y grupo. El aula se asigna en la programación (M3).
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Curso</TableHead>
                  <TableHead>Sección</TableHead>
                  <TableHead>Franjas propuestas</TableHead>
                  <TableHead className="text-right">Vacantes</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {secciones.map((s) => (
                  <TableRow key={s.idSeccion}>
                    <TableCell>
                      <span className="font-mono text-xs">{s.curso.codigoCurso}</span>{" "}
                      <span className="hidden xl:inline">{s.curso.nombreCurso}</span>
                    </TableCell>
                    <TableCell className="font-medium">{s.codigoSeccion}</TableCell>
                    <TableCell className="min-w-40 whitespace-normal">
                      <Sesiones sesiones={s.horarios.map((h) => ({ dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion }))} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{s.vacantesTotales}</TableCell>
                    <TableCell><Badge variant={s.estado === "PROPUESTA" ? "outline" : "secondary"}>{s.estado}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}

function Indicador({ valor, etiqueta }: { valor: number; etiqueta: string }) {
  return (
    <Card size="sm">
      <CardContent className="grid gap-0.5">
        <span className="text-2xl font-semibold tabular-nums">{valor}</span>
        <span className="text-sm text-muted-foreground">{etiqueta}</span>
      </CardContent>
    </Card>
  );
}
