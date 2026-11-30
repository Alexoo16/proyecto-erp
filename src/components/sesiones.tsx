import type { DiaSemana, TipoSesion } from "@/generated/prisma/enums";
import { franjaTexto, ordenarSesiones } from "@/lib/formato";
import { cn } from "@/lib/utils";

/** Lista compacta de sesiones: «Lun 08:00–10:00 T · Mié 10:00–12:00 L». */
export function Sesiones({
  sesiones, className,
}: {
  sesiones: { dia: DiaSemana; inicio: number; fin: number; tipo: TipoSesion; aula?: string | null }[];
  className?: string;
}) {
  return (
    <span className={cn("flex flex-wrap gap-x-3 gap-y-0.5 text-xs tabular-nums", className)}>
      {ordenarSesiones(sesiones).map((s) => (
        <span key={`${s.dia}-${s.inicio}`} className="whitespace-nowrap">
          {franjaTexto(s)}{" "}
          <span
            title={s.tipo === "TEORIA" ? "Teoría" : "Laboratorio"}
            className={cn(
              "rounded px-1 font-medium",
              s.tipo === "TEORIA" ? "bg-muted text-muted-foreground" : "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
            )}
          >
            {s.tipo === "TEORIA" ? "T" : "L"}
          </span>
          {s.aula && <span className="text-muted-foreground"> · {s.aula}</span>}
        </span>
      ))}
    </span>
  );
}
