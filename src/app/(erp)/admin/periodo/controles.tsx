"use client";

import { ArrowLeft, ArrowRight, CircleCheck, CircleX } from "lucide-react";
import { Confirmar } from "@/components/confirmar";
import { Campo, Formulario } from "@/components/formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FasePeriodo } from "@/generated/prisma/enums";
import { cambiarFase, guardarParametros } from "./actions";

type Requisito = { texto: string; cumple: boolean; detalle?: string };
type Paso = { fase: FasePeriodo; label: string } | null;

export function ControlFase({ anterior, siguiente, requisitos }: { anterior: Paso; siguiente: Paso; requisitos: Requisito[] }) {
  const bloqueado = requisitos.some((r) => !r.cumple);

  return (
    <div className="grid gap-4">
      {siguiente && requisitos.length > 0 && (
        <div className="grid gap-2">
          <p className="text-sm font-medium">Requisitos para pasar a «{siguiente.label}»</p>
          <ul className="grid gap-1.5">
            {requisitos.map((r) => (
              <li key={r.texto} className="flex items-start gap-2 text-sm">
                {r.cumple
                  ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  : <CircleX className="mt-0.5 size-4 shrink-0 text-destructive" />}
                <span>
                  {r.texto}
                  {r.detalle && <span className="block text-xs text-muted-foreground">{r.detalle}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-2">
        {anterior ? (
          <Confirmar
            boton={<Button variant="outline"><ArrowLeft /> Volver a {anterior.label}</Button>}
            titulo={`¿Volver a «${anterior.label}»?`}
            descripcion="Úsalo para corregir la planificación. El cambio queda registrado en la auditoría."
            textoConfirmar="Retroceder"
            accion={() => cambiarFase(anterior.fase)}
          />
        ) : <span />}
        {siguiente && (
          <Confirmar
            deshabilitado={bloqueado}
            boton={<Button disabled={bloqueado}>Avanzar a {siguiente.label} <ArrowRight /></Button>}
            titulo={`¿Pasar a «${siguiente.label}»?`}
            descripcion="La fase determina qué operaciones están abiertas para cada rol. El cambio queda registrado en la auditoría."
            textoConfirmar="Avanzar"
            accion={() => cambiarFase(siguiente.fase)}
          />
        )}
      </div>
    </div>
  );
}

export function FormParametros({
  valores,
}: {
  valores: { fechaInicio: string; fechaFin: string; creditosMinimos: number; creditosMaximos: number; alumnosPorSeccion: number };
}) {
  return (
    <Formulario accion={guardarParametros} textoEnviar="Guardar parámetros">
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo name="fechaInicio" label="Inicio de clases">
          <Input id="fechaInicio" name="fechaInicio" type="date" defaultValue={valores.fechaInicio} required />
        </Campo>
        <Campo name="fechaFin" label="Fin de clases">
          <Input id="fechaFin" name="fechaFin" type="date" defaultValue={valores.fechaFin} required />
        </Campo>
        <Campo name="alumnosPorSeccion" label="Alumnos por sección" ayuda="Ratio pedagógico para sugerir secciones">
          <Input id="alumnosPorSeccion" name="alumnosPorSeccion" type="number" min={5} max={120} defaultValue={valores.alumnosPorSeccion} required />
        </Campo>
        <Campo name="creditosMinimos" label="Créditos mínimos" ayuda="Para conservar la condición regular">
          <Input id="creditosMinimos" name="creditosMinimos" type="number" min={1} max={30} defaultValue={valores.creditosMinimos} required />
        </Campo>
        <Campo name="creditosMaximos" label="Créditos máximos">
          <Input id="creditosMaximos" name="creditosMaximos" type="number" min={1} max={30} defaultValue={valores.creditosMaximos} required />
        </Campo>
      </div>
    </Formulario>
  );
}
