import { ICONOS } from "@/components/iconos";
import { Badge } from "@/components/ui/badge";
import { pantallaDe } from "@/lib/navegacion";

/** Título de pantalla con su trazabilidad (P-xx, CU, RN) tomada del mapa de navegación. */
export function Encabezado({ ruta, acciones }: { ruta: string; acciones?: React.ReactNode }) {
  const p = pantallaDe(ruta);
  if (!p) return null;
  const Icon = ICONOS[p.icono];
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
          <Icon className="size-5" />
        </span>
        <div className="grid gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">{p.titulo}</h1>
          <p className="text-muted-foreground">{p.descripcion}</p>
          <div className="flex flex-wrap gap-1.5">
            {[p.codigo, ...p.casosDeUso, ...p.reglas].filter(Boolean).map((t) => (
              <Badge key={t} variant="outline" className="font-mono text-[11px]">{t}</Badge>
            ))}
          </div>
        </div>
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}
