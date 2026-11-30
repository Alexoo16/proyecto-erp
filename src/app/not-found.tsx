import { Compass } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NoEncontrado() {
  return (
    <main className="mx-auto grid min-h-svh max-w-md content-center justify-items-center gap-4 px-4 text-center">
      <Compass className="size-10 text-muted-foreground" />
      <h1 className="text-xl font-semibold">Esta página no existe</h1>
      <p className="text-sm text-muted-foreground">Revisa la dirección o vuelve al inicio del ERP.</p>
      <div className="flex gap-2">
        <Link href="/" className={buttonVariants()}>Ir al inicio</Link>
        <Link href="/cartelera" className={buttonVariants({ variant: "outline" })}>Cartelera digital</Link>
      </div>
    </main>
  );
}
