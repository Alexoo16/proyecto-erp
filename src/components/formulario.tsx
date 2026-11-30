"use client";

import { LoaderCircle } from "lucide-react";
import { createContext, startTransition, use, useActionState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { Resultado } from "@/lib/acciones";
import { cn } from "@/lib/utils";

type Accion = (prev: Resultado, fd: FormData) => Promise<Resultado>;

const ErroresCtx = createContext<Record<string, string>>({});

/**
 * Formulario conectado a una Server Action. No reinicia los campos si la acción
 * devuelve un error (React 19 los reinicia con `action`), así que se envía por onSubmit.
 */
export function Formulario({
  accion, onExito, children, textoEnviar = "Guardar", className, pie,
}: {
  accion: Accion;
  onExito?: () => void;
  children: React.ReactNode;
  textoEnviar?: string;
  className?: string;
  pie?: React.ReactNode;
}) {
  const [estado, enviar, pendiente] = useActionState<Resultado, FormData>(async (prev, fd) => {
    const r = await accion(prev, fd);
    if (r?.ok) {
      toast.success(r.mensaje);
      onExito?.();
    }
    return r;
  }, undefined);

  const campos = estado && !estado.ok ? (estado.campos ?? {}) : {};

  return (
    <form
      className={cn("grid gap-4", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => enviar(fd));
      }}
    >
      <ErroresCtx value={campos}>{children}</ErroresCtx>
      {estado && !estado.ok && (
        <p role="alert" className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">{estado.error}</p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {pie}
        <Button type="submit" disabled={pendiente}>
          {pendiente && <LoaderCircle className="animate-spin" />}
          {textoEnviar}
        </Button>
      </div>
    </form>
  );
}

/** Etiqueta + control + mensaje de error del campo `name`. */
export function Campo({
  name, label, ayuda, children, className,
}: {
  name: string;
  label: string;
  ayuda?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const error = use(ErroresCtx)[name];
  return (
    <div className={cn("grid gap-1.5", className)} data-invalid={error ? "" : undefined}>
      <Label htmlFor={name}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : ayuda ? (
        <p className="text-xs text-muted-foreground">{ayuda}</p>
      ) : null}
    </div>
  );
}

/** Diálogo con un Formulario dentro. El contenido se monta al abrir, así el estado se reinicia. */
export function DialogoFormulario({
  abierto, onAbiertoChange, titulo, descripcion, accion, textoEnviar, children, pie, ancho = "sm:max-w-lg",
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  titulo: string;
  descripcion?: string;
  accion: Accion;
  textoEnviar?: string;
  children: React.ReactNode;
  pie?: React.ReactNode;
  ancho?: string;
}) {
  return (
    <Dialog open={abierto} onOpenChange={onAbiertoChange}>
      <DialogContent className={cn("max-h-[90svh] overflow-y-auto", ancho)}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descripcion && <DialogDescription>{descripcion}</DialogDescription>}
        </DialogHeader>
        <Formulario accion={accion} onExito={() => onAbiertoChange(false)} textoEnviar={textoEnviar} pie={pie}>
          {children}
        </Formulario>
      </DialogContent>
    </Dialog>
  );
}

// DialogFooter se reexporta por comodidad para diálogos sin formulario.
export { DialogFooter };
