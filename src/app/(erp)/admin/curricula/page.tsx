import type { Metadata } from "next";
import { Encabezado } from "@/components/encabezado";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { Malla } from "./malla";

export const metadata: Metadata = { title: "Plan y prerrequisitos" };

export default async function CurriculaPage() {
  await requireUsuario("/admin/curricula");

  const plan = await db.planEstudio.findFirst({
    where: { estado: "ACTIVO" },
    include: {
      cursos: {
        orderBy: [{ cicloNivel: "asc" }, { codigoCurso: "asc" }],
        include: {
          requisitos: { select: { idCursoRequisito: true } },
          _count: { select: { secciones: true, historial: true } },
        },
      },
    },
  });

  if (!plan) {
    return <p className="text-muted-foreground">No hay un plan de estudios activo.</p>;
  }

  const cursos = plan.cursos.map(({ requisitos, _count, ...c }) => ({
    ...c,
    requisitos: requisitos.map((r) => r.idCursoRequisito),
    enUso: _count.secciones + _count.historial > 0,
  }));
  const totalPrerrequisitos = cursos.reduce((s, c) => s + c.requisitos.length, 0);

  return (
    <div className="mx-auto grid grid-cols-1 max-w-7xl gap-6">
      <Encabezado ruta="/admin/curricula" />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card size="sm">
          <CardContent className="grid gap-1">
            <span className="text-sm text-muted-foreground">Plan de estudios</span>
            <span className="flex items-center gap-2 text-lg font-semibold">
              {plan.codigoPlan} <Badge variant="secondary">{plan.estado === "ACTIVO" ? "Activo" : "Inactivo"}</Badge>
            </span>
          </CardContent>
        </Card>
        <Indicador valor={cursos.length} etiqueta="Asignaturas" />
        <Indicador valor={cursos.reduce((s, c) => s + c.creditos, 0)} etiqueta="Créditos del plan" />
        <Indicador valor={totalPrerrequisitos} etiqueta="Relaciones de prerrequisito" />
      </div>

      <Malla cursos={cursos} />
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
