import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { Encabezado } from "@/components/encabezado";
import { Card, CardContent } from "@/components/ui/card";
import { candidatasPara, sugerenciaSinAula } from "@/lib/aulas";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { FASE_LABEL } from "@/lib/navegacion";
import { cargarProgramacion } from "@/lib/programacion-datos";
import { PanelProgramacion } from "./panel-programacion";

export const metadata: Metadata = { title: "Programación de aulas" };

const HORAS_SEMANA = 14 * 6; // jornada de 08:00 a 22:00, lunes a sábado

export default async function ProgramacionPage() {
  await requireUsuario("/programacion");
  const periodo = await getPeriodoActual();
  if (!periodo) return <p className="text-muted-foreground">No hay un periodo vigente.</p>;

  const { secciones, sesiones, ambientes } = await cargarProgramacion(db, periodo.idPeriodo);
  const editable = periodo.fase === "PROGRAMACION";
  const nombreAula = new Map(ambientes.map((a) => [a.idAula, a.nombre]));

  const filas = secciones.map((s) => ({
    idSeccion: s.idSeccion,
    etiqueta: `${s.curso.codigoCurso} ${s.codigoSeccion}`,
    nombreCurso: s.curso.nombreCurso,
    ciclo: s.curso.cicloNivel,
    docente: s.docente ? `${s.docente.apellidos}, ${s.docente.nombres}` : "—",
    vacantes: s.vacantesTotales,
    estado: s.estado,
    sesiones: sesiones
      .filter((x) => x.idSeccion === s.idSeccion)
      .map((x) => {
        const candidatas = candidatasPara(x, ambientes, sesiones);
        return {
          idHorario: x.idHorario, dia: x.dia, inicio: x.inicio, fin: x.fin, tipo: x.tipo,
          aula: x.idAula ? (nombreAula.get(x.idAula) ?? null) : null,
          candidatas,
          sugerencia: candidatas.some((c) => c.apta) ? null : sugerenciaSinAula(x, ambientes),
        };
      }),
  }));

  const uso = ambientes.map((a) => {
    const horas = sesiones.filter((s) => s.idAula === a.idAula).reduce((h, s) => h + (s.fin - s.inicio) / 60, 0);
    return { ...a, horas, porcentaje: Math.round((horas / HORAS_SEMANA) * 100) };
  });

  const conAula = sesiones.filter((s) => s.idAula != null).length;
  const habilitadas = secciones.filter((s) => s.estado === "HABILITADA").length;
  const operativas = uso.filter((a) => a.estado === "HABILITADO");
  const usoPromedio = operativas.length ? Math.round(operativas.reduce((p, a) => p + a.porcentaje, 0) / operativas.length) : 0;

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <Encabezado ruta="/programacion" />

      {!editable && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0" />
          La programación de aulas se realiza en la fase «Programación de aulas». El periodo está en «{FASE_LABEL[periodo.fase]}»; se muestra en modo consulta.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Indicador valor={`${conAula} / ${sesiones.length}`} etiqueta="Sesiones con aula" />
        <Indicador valor={`${habilitadas} / ${secciones.length}`} etiqueta="Secciones habilitadas" />
        <Indicador valor={String(sesiones.length - conAula)} etiqueta="Sesiones sin aula" />
        <Indicador valor={`${usoPromedio} %`} etiqueta="Uso promedio de ambientes" />
      </div>

      <PanelProgramacion filas={filas} uso={uso} editable={editable} />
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
