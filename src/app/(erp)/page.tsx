import { ArrowRight, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { ICONOS } from "@/components/iconos";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { accionRecomendada } from "@/lib/fases";
import { FASE_LABEL, menuPara, ROL_LABEL } from "@/lib/navegacion";

const fecha = (d: Date) => d.toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export default async function InicioPage({ searchParams }: PageProps<"/">) {
  const usuario = await requireUsuario();
  const { denegado } = await searchParams;
  const periodo = await getPeriodoActual();

  const [cursos, estudiantes, docentes, aulas] = await Promise.all([
    db.curso.count(),
    db.estudiante.count(),
    db.docente.count(),
    db.aula.count({ where: { estadoOperativo: "HABILITADO" } }),
  ]);
  const modulos = menuPara(usuario.rol);
  const accion = periodo ? accionRecomendada(periodo.fase, usuario.rol) : null;

  return (
    <div className="mx-auto grid grid-cols-1 max-w-5xl gap-8">
      <div className="grid gap-1">
        <p className="text-sm text-muted-foreground">{ROL_LABEL[usuario.rol]}</p>
        <h1 className="text-2xl font-semibold tracking-tight">Hola, {usuario.nombre.split(" ")[0]}</h1>
      </div>

      {denegado && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <ShieldAlert className="size-4" /> Tu rol no tiene acceso a esa pantalla (RNF-05).
        </div>
      )}

      {periodo && (
        <Card>
          <CardHeader>
            <CardDescription>Periodo académico vigente</CardDescription>
            <CardTitle className="flex flex-wrap items-center gap-3 text-xl">
              {periodo.codigo}
              <Badge>{FASE_LABEL[periodo.fase]}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            {accion && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-primary/5 px-4 py-3">
                <p className="text-sm font-medium">{accion.texto}</p>
                <Link href={accion.href} className={buttonVariants()}>
                  {accion.boton} <ArrowRight />
                </Link>
              </div>
            )}
            <div className="grid gap-4 text-sm sm:grid-cols-3">
              <Dato etiqueta="Clases" valor={`${fecha(periodo.fechaInicio)} – ${fecha(periodo.fechaFin)}`} />
              <Dato etiqueta="Créditos por alumno" valor={`${periodo.creditosMinimos} a ${periodo.creditosMaximos}`} />
              <Dato etiqueta="Alumnos por sección" valor={String(periodo.alumnosPorSeccion)} />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Indicador valor={cursos} etiqueta="Cursos en el plan" />
        <Indicador valor={estudiantes} etiqueta="Estudiantes" />
        <Indicador valor={docentes} etiqueta="Docentes" />
        <Indicador valor={aulas} etiqueta="Aulas operativas" />
      </div>

      <div className="grid gap-4">
        <h2 className="text-lg font-semibold">Tus pantallas</h2>
        {modulos.map((m) => (
          <div key={m.id} className="grid gap-2">
            <p className="text-sm font-medium text-muted-foreground">{m.titulo}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {m.pantallas.map((p) => {
                const Icon = ICONOS[p.icono];
                return (
                  <Link key={p.href} href={p.href} className="group">
                    <Card className="h-full transition-colors group-hover:bg-muted/50">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <Icon className="size-4" /> {p.titulo}
                        </CardTitle>
                        <CardDescription>{p.descripcion}</CardDescription>
                      </CardHeader>
                      {p.codigo && (
                        <CardContent className="flex flex-wrap gap-1.5">
                          <Badge variant="outline">{p.codigo}</Badge>
                          {p.casosDeUso.map((c) => <Badge key={c} variant="outline">{c}</Badge>)}
                        </CardContent>
                      )}
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="grid gap-0.5">
      <span className="text-muted-foreground">{etiqueta}</span>
      <span className="font-medium">{valor}</span>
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
