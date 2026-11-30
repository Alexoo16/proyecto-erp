import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

type Cliente = Pick<typeof db, "auditoria"> | Prisma.TransactionClient;

/**
 * RN-07: cada operación queda registrada con fecha, hora y usuario responsable.
 * Dentro de una transacción, pasar `tx` para que la auditoría se confirme o
 * se revierta junto con la operación.
 */
export async function registrarAuditoria(
  evento: {
    idUsuario: number | null;
    accion: string;
    entidad: string;
    idEntidad?: number;
    detalle?: Prisma.InputJsonValue;
  },
  tx: Cliente = db,
) {
  await tx.auditoria.create({ data: evento });
}
