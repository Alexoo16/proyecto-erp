import { LoaderCircle } from "lucide-react";

export default function Cargando() {
  return (
    <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground" role="status">
      <LoaderCircle className="size-4 animate-spin" /> Cargando…
    </div>
  );
}
