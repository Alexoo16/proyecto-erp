import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado } from "@/components/encabezado";
import { buttonVariants } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { cursosAptos } from "@/lib/matricula";
import { FASE_LABEL } from "@/lib/navegacion";
import { nombreAula } from "@/lib/programacion-datos";
import { PanelRectificacion } from "./panel-rectificacion";

export const metadata: Metadata = { title: "Rectificación" };

const incluirSeccion = {
  curso: true,
  docente: { select: { nombres: true, apellidos: true } },
  horarios: { include: { aula: true } },
} satisfies Prisma.SeccionInclude;

type SeccionCompleta = Prisma.SeccionGetPayload<{ include: typeof incluirSeccion }>;

function aOpcion(s: SeccionCompleta) {
  return {
    idSeccion: s.idSeccion,
    codigo: s.codigoSeccion,
    docente: s.docente ? `${s.docente.nombres.split(" ")[0]} ${s.docente.apellidos.split(" ")[0]}` : "Por asignar",
    libres: s.vacantesTotales - s.vacantesOcupadas,
    sesiones: s.horarios.map((h) => ({
      dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion,
      aula: h.aula ? nombreAula(h.aula) : null,
    })),
  };
}

export default async function RectificacionPage() {
  const usuario = await requireUsuario("/rectificacion");
  const periodo = await getPeriodoActual();
  if (!usuario.idEstudiante || !periodo) {
    return <p className="text-muted-foreground">Tu cuenta no está vinculada a un estudiante o no hay periodo vigente.</p>;
  }

  const matricula = await db.matricula.findUnique({
    where: { idEstudiante_idPeriodo: { idEstudiante: usuario.idEstudiante, idPeriodo: periodo.idPeriodo } },
    include: {
      detalles: {
        orderBy: { fechaTransaccion: "asc" },
        include: { seccion: { include: incluirSeccion }, seccionOrigen: { select: { codigoSeccion: true } } },
      },
    },
  });

  if (!matricula) {
    return (
      <div className="mx-auto grid grid-cols-1 max-w-3xl gap-6">
        <Encabezado ruta="/rectificacion" />
        <div className="grid justify-items-start gap-3 rounded-xl border border-dashed p-6">
          <p className="font-medium">No tienes matrícula en el periodo {periodo.codigo}.</p>
          <p className="text-sm text-muted-foreground">La rectificación ajusta una matrícula existente (CU-ACA-02, precondición 2).</p>
          <Link href="/matricula" className={buttonVariants({ variant: "outline" })}>Ir a matrícula</Link>
        </div>
      </div>
    );
  }

  const activos = matricula.detalles.filter((d) => d.estado === "MATRICULADO" || d.estado === "INCORPORADO");
  const idsCursosActivos = activos.map((d) => d.seccion.idCurso);
  const aptos = (await cursosAptos(db, usuario.idEstudiante)).map((a) => a.idCurso);

  const [paralelas, incorporables] = await Promise.all([
    db.seccion.findMany({
      where: { idPeriodo: periodo.idPeriodo, estado: "HABILITADA", idCurso: { in: idsCursosActivos } },
      orderBy: { codigoSeccion: "asc" },
      include: incluirSeccion,
    }),
    db.curso.findMany({
      where: { idCurso: { in: aptos.filter((id) => !idsCursosActivos.includes(id)) } },
      orderBy: [{ cicloNivel: "asc" }, { codigoCurso: "asc" }],
      include: {
        secciones: {
          where: { idPeriodo: periodo.idPeriodo, estado: "HABILITADA" },
          orderBy: { codigoSeccion: "asc" },
          include: incluirSeccion,
        },
      },
    }),
  ]);

  const cursosActuales = activos.map((d) => ({
    idDetalle: d.idDetalle,
    idCurso: d.seccion.idCurso,
    codigo: d.seccion.curso.codigoCurso,
    nombre: d.seccion.curso.nombreCurso,
    creditos: d.seccion.curso.creditos,
    estado: d.estado,
    seccion: aOpcion(d.seccion),
    alternativas: paralelas.filter((p) => p.idCurso === d.seccion.idCurso && p.idSeccion !== d.idSeccion).map(aOpcion),
  }));

  const nuevos = incorporables
    .filter((c) => c.secciones.length > 0)
    .map((c) => ({
      idCurso: c.idCurso, codigo: c.codigoCurso, nombre: c.nombreCurso, ciclo: c.cicloNivel, creditos: c.creditos,
      secciones: c.secciones.map(aOpcion),
    }));

  const movimientos = matricula.detalles
    .filter((d) => d.estado !== "MATRICULADO")
    .map((d) => ({
      idDetalle: d.idDetalle,
      fecha: d.fechaTransaccion.toISOString(),
      estado: d.estado,
      seccion: `${d.seccion.curso.codigoCurso} ${d.seccion.codigoSeccion}`,
      origen: d.seccionOrigen?.codigoSeccion ?? null,
    }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const abierta = periodo.fase === "RECTIFICACION";

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <Encabezado ruta="/rectificacion" />
      {!abierta && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0" />
          CU-ACA-02 FA-1: la rectificación no está abierta (el periodo {periodo.codigo} está en «{FASE_LABEL[periodo.fase]}»). Tu matrícula se muestra en modo de solo lectura.
        </div>
      )}
      <PanelRectificacion
        abierta={abierta}
        cursos={cursosActuales}
        nuevos={nuevos}
        movimientos={movimientos}
        creditosMinimos={periodo.creditosMinimos}
        creditosMaximos={periodo.creditosMaximos}
      />
    </div>
  );
}
