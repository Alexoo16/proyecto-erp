import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado } from "@/components/encabezado";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { Prisma } from "@/generated/prisma/client";
import type { CondicionAcademica } from "@/generated/prisma/enums";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { TablaDocentes } from "./tabla-docentes";
import { TablaEstudiantes } from "./tabla-estudiantes";

export const metadata: Metadata = { title: "Docentes y alumnos" };

const POR_PAGINA = 20;
const CONDICIONES: CondicionAcademica[] = ["REGULAR", "INVICTO", "OBSERVADO"];

export default async function PadronPage({ searchParams }: PageProps<"/admin/padron">) {
  await requireUsuario("/admin/padron");
  const sp = await searchParams;
  const tab = sp.tab === "estudiantes" ? "estudiantes" : "docentes";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const condicion = CONDICIONES.find((c) => c === sp.condicion);
  const pagina = Math.max(1, Number(sp.p) || 1);

  const busqueda = (campos: string[]) =>
    q ? { OR: campos.map((c) => ({ [c]: { contains: q, mode: "insensitive" as const } })) } : {};

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <Encabezado ruta="/admin/padron" />

      <nav className="flex gap-1 rounded-lg bg-muted p-1 sm:w-fit" aria-label="Padrón">
        {(["docentes", "estudiantes"] as const).map((t) => (
          <Link
            key={t}
            href={`/admin/padron?tab=${t}`}
            aria-current={tab === t ? "page" : undefined}
            className={cn(
              "flex-1 rounded-md px-4 py-1.5 text-center text-sm font-medium transition-colors sm:flex-none",
              tab === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t === "docentes" ? "Docentes" : "Estudiantes"}
          </Link>
        ))}
      </nav>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="tab" value={tab} />
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q" defaultValue={q} className="pl-8" aria-label="Buscar"
            placeholder={tab === "docentes" ? "Buscar por código, nombre o correo" : "Buscar por código, nombre o correo"}
          />
        </div>
        {tab === "estudiantes" && (
          <NativeSelect name="condicion" defaultValue={condicion ?? ""} aria-label="Condición" className="w-44">
            <option value="">Todas las condiciones</option>
            <option value="REGULAR">Regular</option>
            <option value="INVICTO">Invicto</option>
            <option value="OBSERVADO">Observado</option>
          </NativeSelect>
        )}
        <Button type="submit" variant="outline">Buscar</Button>
      </form>

      {tab === "docentes"
        ? <SeccionDocentes where={busqueda(["codigoDocente", "nombres", "apellidos", "correoInstitucional"])} />
        : <SeccionEstudiantes
            where={{ ...busqueda(["codigoEstudiante", "nombres", "apellidos", "correoInstitucional"]), ...(condicion ? { condicionAcademica: condicion } : {}) }}
            pagina={pagina}
            enlace={(p) => `/admin/padron?${new URLSearchParams({ tab, q, condicion: condicion ?? "", p: String(p) })}`}
          />}
    </div>
  );
}

async function SeccionDocentes({ where }: { where: Prisma.DocenteWhereInput }) {
  const periodo = await getPeriodoActual();
  const docentes = await db.docente.findMany({
    where,
    orderBy: { codigoDocente: "asc" },
    include: {
      secciones: {
        where: { idPeriodo: periodo?.idPeriodo ?? -1 },
        select: { horarios: { select: { horaInicio: true, horaFin: true } } },
      },
    },
  });
  const filas = docentes.map(({ secciones, ...d }) => ({
    ...d,
    secciones: secciones.length,
    horasAsignadas: secciones.flatMap((s) => s.horarios).reduce((h, x) => h + (x.horaFin - x.horaInicio) / 60, 0),
  }));
  return <TablaDocentes docentes={filas} />;
}

async function SeccionEstudiantes({
  where, pagina, enlace,
}: {
  where: Prisma.EstudianteWhereInput;
  pagina: number;
  enlace: (p: number) => string;
}) {
  const [total, estudiantes] = await Promise.all([
    db.estudiante.count({ where }),
    db.estudiante.findMany({
      where,
      orderBy: { codigoEstudiante: "asc" },
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
      include: {
        historial: { where: { estadoAprobacion: "APROBADO" }, select: { curso: { select: { creditos: true } } } },
        _count: { select: { historial: true, matriculas: true } },
      },
    }),
  ]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const filas = estudiantes.map(({ historial, _count, ...e }) => ({
    ...e,
    creditosAprobados: historial.reduce((s, h) => s + h.curso.creditos, 0),
    conHistorial: _count.historial + _count.matriculas > 0,
  }));

  return (
    <div className="grid gap-3">
      <TablaEstudiantes estudiantes={filas} />
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} estudiantes · página {Math.min(pagina, paginas)} de {paginas}</span>
        <div className="flex gap-1">
          <Link
            href={enlace(pagina - 1)} aria-label="Página anterior"
            className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }), pagina <= 1 && "pointer-events-none opacity-50")}
          >
            <ChevronLeft />
          </Link>
          <Link
            href={enlace(pagina + 1)} aria-label="Página siguiente"
            className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }), pagina >= paginas && "pointer-events-none opacity-50")}
          >
            <ChevronRight />
          </Link>
        </div>
      </div>
    </div>
  );
}
