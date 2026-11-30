import type { Metadata } from "next";
import { Encabezado } from "@/components/encabezado";
import { Card, CardContent } from "@/components/ui/card";
import { requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { TablaAulas } from "./tabla-aulas";

export const metadata: Metadata = { title: "Inventario de aulas" };

export default async function AulasPage() {
  await requireUsuario("/admin/aulas");

  const aulas = await db.aula.findMany({
    orderBy: [{ pabellon: "asc" }, { numeroAula: "asc" }],
    include: {
      _count: { select: { horarios: { where: { seccion: { estado: { not: "CERRADA" } } } } } },
    },
  });

  const operativas = aulas.filter((a) => a.estadoOperativo === "HABILITADO");
  const filas = aulas.map(({ _count, ...a }) => ({ ...a, sesiones: _count.horarios }));

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <Encabezado ruta="/admin/aulas" />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Indicador valor={aulas.length} etiqueta="Ambientes registrados" />
        <Indicador valor={operativas.filter((a) => a.tipoAmbiente === "TEORIA").length} etiqueta="Aulas teóricas operativas" />
        <Indicador valor={operativas.filter((a) => a.tipoAmbiente === "LABORATORIO").length} etiqueta="Laboratorios operativos" />
        <Indicador valor={operativas.reduce((s, a) => s + a.aforoMaximo, 0)} etiqueta="Aforo total operativo" />
      </div>

      <TablaAulas aulas={filas} />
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
