import { z } from "zod";

/** Id opcional que llega como "" en formularios de creación. */
export const idOpcional = z.preprocess(
  (v) => (v === "" || v == null ? undefined : v),
  z.coerce.number().int().positive().optional(),
);

/** Entero desde un <input type="number">, con mensajes en español. */
export function entero(etiqueta: string, { min = 0, max = 10_000 }: { min?: number; max?: number } = {}) {
  return z.coerce
    .number({ error: `${etiqueta}: ingresa un número` })
    .int(`${etiqueta} debe ser un número entero`)
    .min(min, `${etiqueta} debe ser al menos ${min}`)
    .max(max, `${etiqueta} no puede pasar de ${max}`);
}

export const textoOpcional = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : null));

/** Resultado que devuelven las Server Actions de formularios. */
export type Resultado =
  | { ok: true; mensaje: string }
  | { ok: false; error: string; campos?: Record<string, string> }
  | undefined;

export function errorDeValidacion(error: z.ZodError): Resultado {
  const campos: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? "");
    if (campo && !campos[campo]) campos[campo] = issue.message;
  }
  return { ok: false, error: "Revisa los campos marcados.", campos };
}

/** Convierte FormData en objeto, ignorando los campos internos que agrega React. */
export function datosDe(fd: FormData): Record<string, FormDataEntryValue> {
  return Object.fromEntries([...fd.entries()].filter(([k]) => !k.startsWith("$ACTION")));
}
