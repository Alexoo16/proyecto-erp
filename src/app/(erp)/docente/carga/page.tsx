import { Download, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresco } from "@/components/auto-refresco";
import { Encabezado } from "@/components/encabezado";
import { type Bloque, HorarioSemanal } from "@/components/horario-semanal";
import { Sesiones } from "@/components/sesiones";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cargaLectiva, padronSeccion } from "@/lib/carga-docente";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { horasDe } from "@/lib/horarios";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mi carga lectiva" };

export default async function CargaPage({ searchParams }: PageProps<"/docente/carga">) {
  const usuario = await requireUsuario("/docente/carga");
  const periodo = await getPeriodoActual();
  if (!usuario.idDocente || !periodo) {
    return <p className="text-muted-foreground">Tu cuenta no está vinculada a un docente o no hay periodo vigente.</p>;
  }

  const secciones = await cargaLectiva(usuario.idDocente, periodo.idPeriodo);
  if (secciones.length === 0) {
    return (
      <div className="mx-auto grid grid-cols-1 max-w-5xl gap-6">
        <Encabezado ruta="/docente/carga" />
        {/* CU-DOC-03 FA-1 */}
        <p className="rounded-xl border border-dashed px-4 py-10 text-center text-muted-foreground">
          No registra secciones asignadas en el periodo actual.
        </p>
      </div>
    );
  }

  const sp = await searchParams;
  const elegida = secciones.find((s) => String(s.idSeccion) === sp.seccion) ?? secciones[0];
  const padron = await padronSeccion(elegida.idSeccion, usuario.idDocente);
  const horas = secciones.reduce((h, s) => h + horasDe(s.sesiones), 0);

  const bloques: Bloque[] = secciones.flatMap((s) =>
    s.sesiones.map((x) => ({
      clave: `${s.idSeccion}-${x.dia}-${x.inicio}`, dia: x.dia, inicio: x.inicio, fin: x.fin, color: s.color,
      titulo: `${s.etiqueta} · ${x.tipo === "TEORIA" ? "T" : "L"}`, lugar: x.aula ?? "Aula por asignar", detalle: s.nombreCurso,
    })),
  );

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-6">
      <AutoRefresco segundos={30} />
      <Encabezado ruta="/docente/carga" />

      <Card>
        <CardHeader>
          <CardTitle>Cronograma de cátedra · {periodo.codigo}</CardTitle>
          <CardDescription>{secciones.length} secciones · {horas} horas lectivas semanales</CardDescription>
        </CardHeader>
        <CardContent><HorarioSemanal bloques={bloques} /></CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="grid content-start gap-2">
          <h2 className="text-lg font-semibold">Mis secciones</h2>
          <ul className="grid gap-2">
            {secciones.map((s) => (
              <li key={s.idSeccion}>
                <Link
                  href={`/docente/carga?seccion=${s.idSeccion}`}
                  scroll={false}
                  className={cn(
                    "grid gap-1 rounded-xl border p-3 transition-colors hover:bg-muted/50",
                    s.idSeccion === elegida.idSeccion && "border-primary bg-primary/5",
                  )}
                >
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{s.etiqueta} <span className="font-normal text-muted-foreground">{s.nombreCurso}</span></span>
                    <Badge variant="outline" className="tabular-nums"><Users /> {s.matriculados}/{s.vacantes}</Badge>
                  </span>
                  <Sesiones sesiones={s.sesiones} />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2">
              Padrón de {padron?.etiqueta}
              <a href={`/docente/carga/padron/${elegida.idSeccion}`} className={buttonVariants({ variant: "outline", size: "sm" })} download>
                <Download /> Exportar CSV
              </a>
            </CardTitle>
            <CardDescription>
              Matriculados activos en tiempo real, incluidos los cambios de la rectificación · {padron?.alumnos.length ?? 0} estudiantes
            </CardDescription>
          </CardHeader>
          <CardContent>
            {padron && padron.alumnos.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">N.°</TableHead>
                      <TableHead>Código</TableHead>
                      <TableHead>Estudiante</TableHead>
                      <TableHead className="hidden 2xl:table-cell">Correo</TableHead>
                      <TableHead>Inscripción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {padron.alumnos.map((a, i) => (
                      <TableRow key={a.codigo}>
                        <TableCell className="tabular-nums text-muted-foreground">{i + 1}</TableCell>
                        <TableCell className="font-mono text-xs">{a.codigo}</TableCell>
                        <TableCell className="whitespace-normal">{a.apellidos}, {a.nombres}</TableCell>
                        <TableCell className="hidden text-muted-foreground 2xl:table-cell">{a.correo}</TableCell>
                        <TableCell>
                          <Badge variant={a.via === "Rectificación" ? "secondary" : "outline"}>{a.via}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aún no hay estudiantes matriculados en esta sección.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
