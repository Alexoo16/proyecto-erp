"use client";

import { LoaderCircle } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Resultado } from "@/lib/acciones";

/** Botón que pide confirmación antes de ejecutar una Server Action sin formulario. */
export function Confirmar({
  boton, titulo, descripcion, textoConfirmar = "Confirmar", destructivo = false, accion, children, deshabilitado,
}: {
  boton: React.ReactElement<React.ComponentProps<typeof Button>>;
  titulo: string;
  descripcion: React.ReactNode;
  textoConfirmar?: string;
  destructivo?: boolean;
  accion: () => Promise<Resultado>;
  children?: React.ReactNode;
  deshabilitado?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const ejecutar = () =>
    iniciar(async () => {
      const r = await accion();
      if (r?.ok) {
        toast.success(r.mensaje);
        setAbierto(false);
      } else if (r) {
        setError(r.error);
      }
    });

  return (
    <>
      <span
        onClickCapture={(e) => {
          if (deshabilitado) return;
          e.preventDefault();
          setError(null);
          setAbierto(true);
        }}
        className="contents"
      >
        {boton}
      </span>
      <AlertDialog open={abierto} onOpenChange={setAbierto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{titulo}</AlertDialogTitle>
            <AlertDialogDescription>{descripcion}</AlertDialogDescription>
          </AlertDialogHeader>
          {children}
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant={destructivo ? "destructive" : "default"}
              disabled={pendiente}
              onClick={ejecutar}
            >
              {pendiente && <LoaderCircle className="animate-spin" />}
              {textoConfirmar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
