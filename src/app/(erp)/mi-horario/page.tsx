import { CalendarX2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado } from "@/components/encabezado";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { fichaHoraria } from "@/lib/ficha";
import { fechaHora } from "@/lib/formato";
import { VistaHorario } from "./vista-horario";

export const metadata: Metadata = { title: "Mi horario y aulas" };

export default async function MiHorarioPage() {
  const usuario = await requireUsuario("/mi-horario");
  const periodo = await getPeriodoActual();
  if (!usuario.idEstudiante || !periodo) {
    return <p className="text-muted-foreground">Tu cuenta no está vinculada a un estudiante o no hay periodo vigente.</p>;
  }
  const [estudiante, ficha] = await Promise.all([
    db.estudiante.findUniqueOrThrow({ where: { idEstudiante: usuario.idEstudiante } }),
    fichaHoraria(usuario.idEstudiante, periodo.idPeriodo),
  ]);

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <div className="print:hidden"><Encabezado ruta="/mi-horario" /></div>

      {!ficha || ficha.cursos.length === 0 ? (
        // CU-ACA-03 FA-1
        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed px-4 py-12 text-center">
          <CalendarX2 className="size-8 text-muted-foreground" />
          <p className="font-medium">No tienes un horario activo en el periodo {periodo.codigo}.</p>
          <p className="text-sm text-muted-foreground">Tu ficha horaria se genera al confirmar la matrícula.</p>
          <Link href="/matricula" className={buttonVariants({ variant: "outline" })}>Ir a matrícula</Link>
        </div>
      ) : (
        <>
          <Card size="sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div className="grid gap-0.5">
                <p className="text-xs text-muted-foreground">Ficha horaria · Periodo {periodo.codigo}</p>
                <p className="font-semibold">{estudiante.apellidos}, {estudiante.nombres}</p>
                <p className="text-sm text-muted-foreground">{estudiante.codigoEstudiante} · {estudiante.correoInstitucional}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge>{ficha.estado === "OFICIALIZADA" ? "Matrícula oficializada" : "Preliminar"}</Badge>
                <span className="tabular-nums">{ficha.cursos.length} cursos · {ficha.creditos} créditos</span>
                <span className="text-muted-foreground">Registrada el {fechaHora(ficha.fecha)}</span>
              </div>
            </CardContent>
          </Card>
          <VistaHorario cursos={ficha.cursos} />
        </>
      )}
    </div>
  );
}
