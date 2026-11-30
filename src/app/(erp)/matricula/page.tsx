import { CircleCheck, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado } from "@/components/encabezado";
import { buttonVariants } from "@/components/ui/button";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { db } from "@/lib/db";
import { fechaHora } from "@/lib/formato";
import { cursosAptos } from "@/lib/matricula";
import { FASE_LABEL } from "@/lib/navegacion";
import { nombreAula } from "@/lib/programacion-datos";
import { Carrito } from "./carrito";

export const metadata: Metadata = { title: "Matrícula regular" };

export default async function MatriculaPage() {
  const usuario = await requireUsuario("/matricula");
  const periodo = await getPeriodoActual();
  if (!usuario.idEstudiante || !periodo) {
    return <p className="text-muted-foreground">Tu cuenta no está vinculada a un estudiante o no hay periodo vigente.</p>;
  }

  const [estudiante, matricula] = await Promise.all([
    db.estudiante.findUniqueOrThrow({ where: { idEstudiante: usuario.idEstudiante } }),
    db.matricula.findUnique({
      where: { idEstudiante_idPeriodo: { idEstudiante: usuario.idEstudiante, idPeriodo: periodo.idPeriodo } },
      include: { detalles: { where: { estado: { in: ["MATRICULADO", "INCORPORADO"] } } } },
    }),
  ]);

  if (matricula) {
    return (
      <div className="mx-auto grid grid-cols-1 max-w-3xl gap-6">
        <Encabezado ruta="/matricula" />
        <div className="grid gap-3 rounded-xl border border-emerald-600/30 bg-emerald-600/5 p-5">
          <p className="flex items-center gap-2 font-medium"><CircleCheck className="size-5 text-emerald-700" /> Ya estás matriculado en {periodo.codigo}</p>
          <p className="text-sm text-muted-foreground">
            {matricula.detalles.length} cursos · {matricula.totalCreditos} créditos · registrada el {fechaHora(matricula.fechaRegistro)}.
            Los cambios de sección, retiros e incorporaciones se hacen en la rectificación.
          </p>
          <Link href="/mi-horario" className={buttonVariants({ className: "w-fit" })}>Ver mi horario y aulas</Link>
        </div>
      </div>
    );
  }

  const abierta = periodo.fase === "MATRICULA";
  const aptos = await cursosAptos(db, estudiante.idEstudiante);
  const repite = new Map(aptos.map((a) => [a.idCurso, a.repitente]));
  const [cursos, bloqueados] = await Promise.all([
    db.curso.findMany({
      where: { idCurso: { in: aptos.map((a) => a.idCurso) } },
      orderBy: [{ cicloNivel: "asc" }, { codigoCurso: "asc" }],
      include: {
        secciones: {
          where: { idPeriodo: periodo.idPeriodo, estado: "HABILITADA" },
          orderBy: { codigoSeccion: "asc" },
          include: {
            docente: { select: { nombres: true, apellidos: true } },
            horarios: { include: { aula: true } },
          },
        },
      },
    }),
    db.curso.count({
      where: {
        idPlan: estudiante.idPlan,
        idCurso: { notIn: aptos.map((a) => a.idCurso) },
        historial: { none: { idEstudiante: estudiante.idEstudiante, estadoAprobacion: "APROBADO" } },
      },
    }),
  ]);

  const oferta = cursos
    .filter((c) => c.secciones.length > 0)
    .map((c) => ({
      idCurso: c.idCurso,
      codigo: c.codigoCurso,
      nombre: c.nombreCurso,
      ciclo: c.cicloNivel,
      creditos: c.creditos,
      repitente: repite.get(c.idCurso) ?? false,
      secciones: c.secciones.map((s) => ({
        idSeccion: s.idSeccion,
        codigo: s.codigoSeccion,
        docente: s.docente ? `${s.docente.nombres.split(" ")[0]} ${s.docente.apellidos.split(" ")[0]}` : "Por asignar",
        libres: s.vacantesTotales - s.vacantesOcupadas,
        totales: s.vacantesTotales,
        sesiones: s.horarios.map((h) => ({
          dia: h.diaSemana, inicio: h.horaInicio, fin: h.horaFin, tipo: h.tipoSesion,
          aula: h.aula ? nombreAula(h.aula) : null,
        })),
      })),
    }));

  return (
    <div className="mx-auto grid grid-cols-1 max-w-7xl gap-6">
      <Encabezado ruta="/matricula" />

      {!abierta && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0" />
          La matrícula regular no está abierta: el periodo {periodo.codigo} está en «{FASE_LABEL[periodo.fase]}». Puedes revisar la oferta y armar tu horario, pero no confirmarlo.
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {estudiante.codigoEstudiante} · {estudiante.nombres} {estudiante.apellidos} · Se muestran solo los {oferta.length} cursos
        cuyos prerrequisitos aprobaste (RN-01){bloqueados ? `; ${bloqueados} cursos del plan siguen bloqueados` : ""}.
      </p>

      <Carrito
        cursos={oferta}
        abierta={abierta}
        creditosMinimos={periodo.creditosMinimos}
        creditosMaximos={periodo.creditosMaximos}
      />
    </div>
  );
}
