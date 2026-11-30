import type { FasePeriodo } from "@/generated/prisma/enums";
import { FASE_LABEL } from "@/lib/navegacion";

/** Mensaje de error si el periodo no está en una de las fases que habilitan la operación; null si puede seguir. */
export function errorDeFase(fase: FasePeriodo, permitidas: FasePeriodo[], operacion: string): string | null {
  if (permitidas.includes(fase)) return null;
  return `${operacion} solo está habilitada en la fase «${permitidas.map((f) => FASE_LABEL[f]).join("» o «")}». El periodo está en «${FASE_LABEL[fase]}».`;
}
