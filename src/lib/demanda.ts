// CU-INF-01: proyección analítica de demanda (barrido curricular).
// Un estudiante es «apto» para un curso si no lo aprobó y aprobó todos sus prerrequisitos (RN-01).
import type { PrismaClient } from "@/generated/prisma/client";

export type FilaDemanda = {
  idCurso: number;
  codigoCurso: string;
  nombreCurso: string;
  cicloNivel: number;
  creditos: number;
  horasTeoria: number;
  horasLab: number;
  aptos: number;
  repitentes: number;
};

export async function proyectarDemanda(db: Pick<PrismaClient, "$queryRaw">, idPlan: number): Promise<FilaDemanda[]> {
  return db.$queryRaw<FilaDemanda[]>`
    WITH aprobados AS (
      SELECT DISTINCT id_estudiante, id_curso FROM historial_academico WHERE estado_aprobacion = 'APROBADO'
    ),
    desaprobados AS (
      SELECT DISTINCT id_estudiante, id_curso FROM historial_academico WHERE estado_aprobacion = 'DESAPROBADO'
    ),
    aptos AS (
      SELECT c.id_curso, e.id_estudiante
        FROM curso c
        JOIN estudiante e ON e.id_plan = c.id_plan
       WHERE c.id_plan = ${idPlan}
         AND NOT EXISTS (SELECT 1 FROM aprobados a WHERE a.id_estudiante = e.id_estudiante AND a.id_curso = c.id_curso)
         AND NOT EXISTS (
               SELECT 1 FROM prerrequisito p
                WHERE p.id_curso = c.id_curso
                  AND NOT EXISTS (SELECT 1 FROM aprobados a
                                   WHERE a.id_estudiante = e.id_estudiante AND a.id_curso = p.id_curso_requisito))
    )
    SELECT c.id_curso           AS "idCurso",
           c.codigo_curso       AS "codigoCurso",
           c.nombre_curso       AS "nombreCurso",
           c.ciclo_nivel        AS "cicloNivel",
           c.creditos           AS "creditos",
           c.horas_teoria       AS "horasTeoria",
           c.horas_laboratorio  AS "horasLab",
           COUNT(a.id_estudiante)::int AS "aptos",
           COUNT(d.id_estudiante)::int AS "repitentes"
      FROM curso c
      LEFT JOIN aptos a        ON a.id_curso = c.id_curso
      LEFT JOIN desaprobados d ON d.id_curso = a.id_curso AND d.id_estudiante = a.id_estudiante
     WHERE c.id_plan = ${idPlan}
     GROUP BY c.id_curso
     ORDER BY c.ciclo_nivel, c.codigo_curso`;
}

/** Secciones sugeridas según el ratio pedagógico del periodo. */
export function seccionesSugeridas(aptos: number, alumnosPorSeccion: number): number {
  return aptos === 0 ? 0 : Math.ceil(aptos / alumnosPorSeccion);
}
