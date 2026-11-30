"use server";

import { revalidatePath } from "next/cache";
import type { Resultado } from "@/lib/acciones";
import { registrarAuditoria } from "@/lib/auditoria";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { proyectarDemanda } from "@/lib/demanda";
import { mensajeDeError } from "@/lib/errores";
import { errorDeFase } from "@/lib/fase-guard";
import { proponerFranjas, type SeccionAProgramar } from "@/lib/horarios";

const RUTA = "/demanda";
const MAX_SECCIONES = 6;

/** CU-INF-01 paso 5: la Dirección de Escuela aprueba la oferta y se generan las secciones con franjas propuestas. */
export async function aprobarOferta(_prev: Resultado, fd: FormData): Promise<Resultado> {
  const usuario = await requireUsuario(RUTA);
  const periodo = await getPeriodoActual();
  if (!periodo) return { ok: false, error: "No hay un periodo vigente." };
  const fase = errorDeFase(periodo.fase, ["PLANIFICACION"], "La aprobación de la oferta");
  if (fase) return { ok: false, error: fase };

  const avanzadas = await db.seccion.count({ where: { idPeriodo: periodo.idPeriodo, estado: { not: "PROPUESTA" } } });
  if (avanzadas > 0) {
    return { ok: false, error: `Ya hay ${avanzadas} secciones con docente asignado; no se puede regenerar la oferta.` };
  }

  const plan = await db.planEstudio.findFirst({ where: { estado: "ACTIVO" } });
  if (!plan) return { ok: false, error: "No hay un plan de estudios activo." };
  const demanda = await proyectarDemanda(db, plan.idPlan);

  const campos: Record<string, string> = {};
  const solicitud = demanda.map((c) => {
    const n = Number(fd.get(`secciones-${c.idCurso}`) ?? 0);
    if (!Number.isInteger(n) || n < 0 || n > MAX_SECCIONES) campos[`secciones-${c.idCurso}`] = `Entre 0 y ${MAX_SECCIONES}`;
    return { curso: c, n };
  });
  if (Object.keys(campos).length) return { ok: false, error: "Revisa el número de secciones.", campos };

  const seccionesPlan: (SeccionAProgramar & { idCurso: number; codigo: string })[] = solicitud.flatMap(({ curso, n }) =>
    Array.from({ length: n }, (_, g) => ({
      clave: `${curso.codigoCurso} G${g + 1}`, idCurso: curso.idCurso, codigo: `G${g + 1}`,
      ciclo: curso.cicloNivel, grupo: g + 1, horasTeoria: curso.horasTeoria, horasLab: curso.horasLab,
    })),
  );
  if (seccionesPlan.length === 0) return { ok: false, error: "La oferta no tiene secciones." };

  // Ambientes operativos con aforo suficiente para las vacantes de cada sección (RN-03).
  const aulas = await db.aula.groupBy({
    by: ["tipoAmbiente"],
    where: { estadoOperativo: "HABILITADO", aforoMaximo: { gte: periodo.alumnosPorSeccion } },
    _count: { _all: true },
  });
  const capacidad = {
    TEORIA: aulas.find((a) => a.tipoAmbiente === "TEORIA")?._count._all ?? 0,
    LABORATORIO: aulas.find((a) => a.tipoAmbiente === "LABORATORIO")?._count._all ?? 0,
  };

  let franjas: ReturnType<typeof proponerFranjas>;
  try {
    franjas = proponerFranjas(seccionesPlan, capacidad);
  } catch (e) {
    return {
      ok: false,
      error: `${e instanceof Error ? e.message : "No se pudieron proponer franjas"}. Reduce el número de secciones o revisa el inventario de aulas (hay ${capacidad.TEORIA} aulas y ${capacidad.LABORATORIO} laboratorios con aforo ≥ ${periodo.alumnosPorSeccion}).`,
    };
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.seccion.deleteMany({ where: { idPeriodo: periodo.idPeriodo, estado: "PROPUESTA" } });
      for (const s of seccionesPlan) {
        await tx.seccion.create({
          data: {
            idCurso: s.idCurso, idPeriodo: periodo.idPeriodo, codigoSeccion: s.codigo,
            vacantesTotales: periodo.alumnosPorSeccion,
            horarios: {
              create: franjas.get(s.clave)!.map((f) => ({
                diaSemana: f.dia, horaInicio: f.inicio, horaFin: f.fin, tipoSesion: f.tipo,
              })),
            },
          },
        });
      }
      await registrarAuditoria({
        idUsuario: usuario.idUsuario, accion: "APROBAR_OFERTA", entidad: "periodo_academico", idEntidad: periodo.idPeriodo,
        detalle: {
          secciones: seccionesPlan.length,
          cursos: solicitud.filter((x) => x.n > 0).length,
          vacantes: seccionesPlan.length * periodo.alumnosPorSeccion,
        },
      }, tx);
    });
  } catch (e) {
    return { ok: false, error: mensajeDeError(e) };
  }

  revalidatePath("/", "layout");
  return { ok: true, mensaje: `Oferta aprobada: ${seccionesPlan.length} secciones generadas con franjas propuestas` };
}
