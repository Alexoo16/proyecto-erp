import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado } from "@/components/encabezado";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { fechaHora } from "@/lib/formato";
import { ROL_LABEL } from "@/lib/navegacion";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Auditoría" };

const POR_PAGINA = 50;

export default async function AuditoriaPage({ searchParams }: PageProps<"/admin/auditoria">) {
  await requireUsuario("/admin/auditoria");
  const sp = await searchParams;
  const entidades = (await db.auditoria.findMany({ distinct: ["entidad"], select: { entidad: true }, orderBy: { entidad: "asc" } }))
    .map((e) => e.entidad);
  const entidad = entidades.find((e) => e === sp.entidad);
  const pagina = Math.max(1, Number(sp.p) || 1);
  const where = entidad ? { entidad } : {};

  const [total, eventos] = await Promise.all([
    db.auditoria.count({ where }),
    db.auditoria.findMany({
      where,
      orderBy: { idAuditoria: "desc" },
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
      include: { usuario: { select: { nombre: true, rol: true } } },
    }),
  ]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const enlace = (p: number) => `/admin/auditoria?${new URLSearchParams({ entidad: entidad ?? "", p: String(p) })}`;

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <Encabezado ruta="/admin/auditoria" />

      <form method="get" className="flex flex-wrap items-center gap-2">
        <NativeSelect name="entidad" defaultValue={entidad ?? ""} aria-label="Entidad" className="w-56">
          <option value="">Todas las entidades</option>
          {entidades.map((e) => <option key={e} value={e}>{e}</option>)}
        </NativeSelect>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>

      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha y hora</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Acción</TableHead>
              <TableHead>Entidad</TableHead>
              <TableHead>Detalle</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {eventos.map((e) => (
              <TableRow key={e.idAuditoria}>
                <TableCell className="whitespace-nowrap tabular-nums">{fechaHora(e.fecha)}</TableCell>
                <TableCell>
                  <span className="block font-medium">{e.usuario?.nombre ?? "Sistema"}</span>
                  {e.usuario && <span className="text-xs text-muted-foreground">{ROL_LABEL[e.usuario.rol]}</span>}
                </TableCell>
                <TableCell><Badge variant="outline" className="font-mono text-[11px]">{e.accion}</Badge></TableCell>
                <TableCell className="font-mono text-xs">{e.entidad}{e.idEntidad ? ` #${e.idEntidad}` : ""}</TableCell>
                <TableCell className="max-w-md truncate font-mono text-xs text-muted-foreground" title={e.detalle ? JSON.stringify(e.detalle) : undefined}>
                  {e.detalle ? JSON.stringify(e.detalle) : ""}
                </TableCell>
              </TableRow>
            ))}
            {eventos.length === 0 && (
              <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">Sin registros.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} registros · página {Math.min(pagina, paginas)} de {paginas}</span>
        <div className="flex gap-1">
          <Link href={enlace(pagina - 1)} aria-label="Página anterior"
            className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }), pagina <= 1 && "pointer-events-none opacity-50")}>
            <ChevronLeft />
          </Link>
          <Link href={enlace(pagina + 1)} aria-label="Página siguiente"
            className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }), pagina >= paginas && "pointer-events-none opacity-50")}>
            <ChevronRight />
          </Link>
        </div>
      </div>
    </div>
  );
}
