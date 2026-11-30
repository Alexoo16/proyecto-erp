import "server-only";
import type { FasePeriodo } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

export type Requisito = { texto: string; cumple: boolean; detalle?: string };

/** Condiciones que deben cumplirse para que el periodo pase a la fase `destino`. */
export async function requisitosParaFase(idPeriodo: number, destino: FasePeriodo): Promise<Requisito[]> {
  const porEstado = await db.seccion.groupBy({
    by: ["estado"], where: { idPeriodo }, _count: { _all: true },
  });
  const n = (e: string) => porEstado.find((x) => x.estado === e)?._count._all ?? 0;
  const total = porEstado.reduce((s, x) => s + x._count._all, 0);

  switch (destino) {
    case "RECOLECCION_DISPONIBILIDAD":
      return [{
        texto: "La Dirección de Escuela aprobó la oferta de secciones (F1)",
        cumple: total > 0,
        detalle: total > 0 ? `${total} secciones` : "Aún no hay secciones para el periodo",
      }];
    case "PROGRAMACION":
      return [{
        texto: "Todas las secciones tienen docente titular (RN-02)",
        cumple: total > 0 && n("PROPUESTA") === 0,
        detalle: n("PROPUESTA") > 0 ? `${n("PROPUESTA")} secciones sin docente` : undefined,
      }];
    case "MATRICULA":
      return [{
        texto: "Todas las secciones están habilitadas, con horario y aula (RN-02, RN-03)",
        cumple: n("HABILITADA") > 0 && n("PROPUESTA") + n("ASIGNADA") === 0,
        detalle: n("PROPUESTA") + n("ASIGNADA") > 0
          ? `${n("PROPUESTA") + n("ASIGNADA")} secciones sin habilitar`
          : undefined,
      }];
    default:
      return [];
  }
}
