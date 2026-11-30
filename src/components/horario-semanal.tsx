import type { DiaSemana } from "@/generated/prisma/enums";
import { DIA_CORTO, DIA_LABEL, DIAS, hora } from "@/lib/formato";
import { cn } from "@/lib/utils";

export type Bloque = {
  clave: string;
  dia: DiaSemana;
  inicio: number;
  fin: number;
  titulo: string;
  detalle?: string;
  lugar?: string;
  color: number;
  conflicto?: boolean;
};

const COLORES = [
  "border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100",
  "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100",
  "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
  "border-violet-300 bg-violet-50 text-violet-950 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-100",
  "border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100",
  "border-teal-300 bg-teal-50 text-teal-950 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-100",
  "border-orange-300 bg-orange-50 text-orange-950 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-100",
  "border-indigo-300 bg-indigo-50 text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-100",
];

const DESDE = 8 * 60;
const HASTA = 22 * 60;

/** Cronograma semanal (lunes a sábado, 08:00–22:00) con bloques posicionados por hora. */
export function HorarioSemanal({ bloques, compacto = false }: { bloques: Bloque[]; compacto?: boolean }) {
  const alto = compacto ? 22 : 44; // px por hora
  const horas = Array.from({ length: (HASTA - DESDE) / 60 }, (_, i) => DESDE / 60 + i);
  const dias = bloques.some((b) => b.dia === "SABADO") ? DIAS : DIAS.slice(0, 5);

  return (
    <div className="overflow-x-auto">
      <div className={cn("grid", compacto ? "min-w-[420px]" : "min-w-[640px]")} style={{ gridTemplateColumns: `3rem repeat(${dias.length}, minmax(0, 1fr))` }}>
        <div />
        {dias.map((d) => (
          <div key={d} className="pb-1 text-center text-xs font-medium text-muted-foreground">
            <span className={compacto ? "" : "hidden sm:inline"}>{compacto ? DIA_CORTO[d] : DIA_LABEL[d]}</span>
            {!compacto && <span className="sm:hidden">{DIA_CORTO[d]}</span>}
          </div>
        ))}

        <div className="relative" style={{ height: horas.length * alto }}>
          {horas.map((h, i) => (
            <span key={h} className="absolute right-1.5 -translate-y-1/2 text-[10px] text-muted-foreground tabular-nums" style={{ top: i * alto }}>
              {String(h).padStart(2, "0")}:00
            </span>
          ))}
        </div>

        {dias.map((d) => (
          <div key={d} className="relative border-l" style={{ height: horas.length * alto }}>
            {horas.map((h, i) => (
              <div key={h} className="absolute inset-x-0 border-t border-dashed border-border/70" style={{ top: i * alto }} />
            ))}
            {bloques
              .filter((b) => b.dia === d)
              .map((b) => (
                <div
                  key={b.clave}
                  title={[b.titulo, b.detalle, b.lugar, `${hora(b.inicio)}–${hora(b.fin)}`].filter(Boolean).join(" · ")}
                  className={cn(
                    "absolute inset-x-0.5 overflow-hidden rounded-md border px-1.5 py-1 leading-tight",
                    COLORES[b.color % COLORES.length],
                    b.conflicto && "z-10 border-2 border-destructive opacity-90",
                  )}
                  style={{ top: ((b.inicio - DESDE) / 60) * alto + 1, height: ((b.fin - b.inicio) / 60) * alto - 2 }}
                >
                  <p className={cn("truncate font-semibold", compacto ? "text-[10px]" : "text-xs")}>{b.titulo}</p>
                  {!compacto && b.lugar && <p className="truncate text-[11px] font-medium">{b.lugar}</p>}
                  {!compacto && b.detalle && <p className="truncate text-[11px] opacity-80">{b.detalle}</p>}
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
