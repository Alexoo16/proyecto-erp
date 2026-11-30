import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { Encabezado } from "@/components/encabezado";
import { Card, CardContent } from "@/components/ui/card";
import { cargaPorDocente, evaluar, rankear } from "@/lib/asignacion";
import { cargarAsignacion } from "@/lib/asignacion-datos";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { horasDe } from "@/lib/horarios";
import { FASE_LABEL } from "@/lib/navegacion";
import { PanelAsignacion } from "./panel-asignacion";

export const metadata: Metadata = { title: "Asignación docente" };

export default async function AsignacionPage() {
  await requireUsuario("/asignacion");
  const periodo = await getPeriodoActual();
  if (!periodo) return <p className="text-muted-foreground">No hay un periodo vigente.</p>;

  const { secciones, docentes } = await cargarAsignacion(db, periodo.idPeriodo);
  const carga = cargaPorDocente(secciones);
  const nombre = new Map(docentes.map((d) => [d.idDocente, d.nombre]));
  const editable = periodo.fase === "RECOLECCION_DISPONIBILIDAD";

  const filas = secciones.map((s) => ({
    idSeccion: s.idSeccion,
    etiqueta: s.etiqueta,
    codigoCurso: s.codigoCurso,
    nombreCurso: s.nombreCurso,
    ciclo: s.ciclo,
    vacantes: s.vacantes,
    estado: s.estado,
    sesiones: s.sesiones,
    horas: horasDe(s.sesiones),
    docente: s.idDocente ? { idDocente: s.idDocente, nombre: nombre.get(s.idDocente) ?? "—" } : null,
    candidatos: rankear(docentes.map((d) => evaluar(s, d, carga))),
  }));

  const resumenDocentes = docentes.map((d) => {
    const asignadas = carga.get(d.idDocente) ?? [];
    return {
      idDocente: d.idDocente,
      nombre: d.nombre,
      maxHoras: d.maxHoras,
      horasDeclaradas: horasDe(d.disponibilidad),
      horasAsignadas: asignadas.reduce((h, s) => h + horasDe(s.sesiones), 0),
      secciones: asignadas.map((s) => s.etiqueta),
    };
  });

  const conDocente = filas.filter((f) => f.docente).length;

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <Encabezado ruta="/asignacion" />

      {!editable && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0" />
          La asignación se realiza en la fase «Recolección de disponibilidad». El periodo está en «{FASE_LABEL[periodo.fase]}»; se muestra en modo consulta.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Indicador valor={`${conDocente} / ${filas.length}`} etiqueta="Secciones con docente" />
        <Indicador valor={String(filas.length - conDocente)} etiqueta="Pendientes (RN-02)" />
        <Indicador valor={String(resumenDocentes.filter((d) => d.horasDeclaradas > 0).length)} etiqueta="Docentes que declararon" />
        <Indicador valor={`${resumenDocentes.reduce((h, d) => h + d.horasAsignadas, 0)} h`} etiqueta="Carga lectiva asignada" />
      </div>

      <PanelAsignacion filas={filas} docentes={resumenDocentes} editable={editable} />
    </div>
  );
}

function Indicador({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  return (
    <Card size="sm">
      <CardContent className="grid gap-0.5">
        <span className="text-2xl font-semibold tabular-nums">{valor}</span>
        <span className="text-sm text-muted-foreground">{etiqueta}</span>
      </CardContent>
    </Card>
  );
}
