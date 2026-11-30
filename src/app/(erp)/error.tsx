"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

export default function ErrorErp({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto grid max-w-lg justify-items-center gap-4 py-16 text-center">
      <TriangleAlert className="size-10 text-destructive" />
      <h1 className="text-xl font-semibold">No pudimos cargar esta pantalla</h1>
      <p className="text-sm text-muted-foreground">
        Puede ser un corte momentáneo de la conexión con la base de datos. Ningún dato se modificó a medias:
        las operaciones del ERP son transaccionales.
      </p>
      {error.digest && <p className="font-mono text-xs text-muted-foreground">Referencia: {error.digest}</p>}
      <div className="flex gap-2">
        <Button onClick={reset}><RotateCcw /> Reintentar</Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>Ir al inicio</Link>
      </div>
    </div>
  );
}
