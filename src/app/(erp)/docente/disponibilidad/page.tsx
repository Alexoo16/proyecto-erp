import { FileCheck2, Lock } from "lucide-react";
import type { Metadata } from "next";
import { Encabezado } from "@/components/encabezado";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { fechaHora } from "@/lib/formato";
import { rangosACeldas } from "@/lib/horarios";
import { FASE_LABEL } from "@/lib/navegacion";
import { DeclaracionForm } from "./declaracion-form";

export const metadata: Metadata = { title: "Mi disponibilidad" };

export default async function DisponibilidadPage() {
  const usuario = await requireUsuario("/docente/disponibilidad");
  const periodo = await getPeriodoActual();
  if (!usuario.idDocente || !periodo) {
    return <p className="text-muted-foreground">Tu cuenta no está vinculada a un docente o no hay periodo vigente.</p>;
  }

  const [docente, cursos, constancia] = await Promise.all([
    db.docente.findUniqueOrThrow({
      where: { idDocente: usuario.idDocente },
      include: {
        disponibilidad: { where: { idPeriodo: periodo.idPeriodo } },
        preferencias: { where: { idPeriodo: periodo.idPeriodo }, select: { idCurso: true } },
        secciones: {
          where: { idPeriodo: periodo.idPeriodo },
          include: { curso: { select: { codigoCurso: true } }, horarios: true },
        },
      },
    }),
    db.curso.findMany({
      where: { plan: { estado: "ACTIVO" } },
      orderBy: [{ cicloNivel: "asc" }, { codigoCurso: "asc" }],
      select: { idCurso: true, codigoCurso: true, nombreCurso: true, cicloNivel: true },
    }),
    db.auditoria.findFirst({
      where: { entidad: "disponibilidad_docente", idEntidad: usuario.idDocente, accion: "DECLARAR_DISPONIBILIDAD" },
      orderBy: { idAuditoria: "desc" },
    }),
  ]);

  const editable = periodo.fase === "RECOLECCION_DISPONIBILIDAD";
  const asignadas = docente.secciones.flatMap((s) =>
    s.horarios.flatMap((h) => rangosACeldas([{ dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin }])
      .map((c) => ({ celda: c, etiqueta: `${s.curso.codigoCurso} ${s.codigoSeccion}` }))),
  );

  return (
    <div className="mx-auto grid grid-cols-1 max-w-5xl gap-6">
      <Encabezado ruta="/docente/disponibilidad" />

      {!editable && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0" />
          CU-DOC-01 FA-2: la ventana de recolección no está abierta (el periodo {periodo.codigo} está en «{FASE_LABEL[periodo.fase]}»).
          Tu declaración se muestra en modo de solo lectura.
        </div>
      )}
      {constancia && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-600/30 bg-emerald-600/5 px-4 py-3 text-sm">
          <FileCheck2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />
          Constancia: declaración registrada el {fechaHora(constancia.fecha)} para el periodo {periodo.codigo}.
        </div>
      )}

      <DeclaracionForm
        editable={editable}
        horasContrato={docente.maxHorasLectivas}
        celdasIniciales={rangosACeldas(docente.disponibilidad.map((d) => ({ dia: d.diaSemana, inicio: d.horaInicio, fin: d.horaFin })))}
        asignadas={asignadas}
        cursos={cursos}
        preferencias={docente.preferencias.map((p) => p.idCurso)}
      />
    </div>
  );
}
