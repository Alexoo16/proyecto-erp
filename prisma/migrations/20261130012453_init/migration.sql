-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ESTUDIANTE', 'DOCENTE', 'DIRECTOR_DEPARTAMENTO', 'DIRECTOR_ESCUELA', 'ADMINISTRADOR');

-- CreateEnum
CREATE TYPE "EstadoPlan" AS ENUM ('ACTIVO', 'INACTIVO');

-- CreateEnum
CREATE TYPE "TipoCurso" AS ENUM ('OBLIGATORIO', 'ELECTIVO');

-- CreateEnum
CREATE TYPE "TipoContrato" AS ENUM ('NOMBRADO_TC', 'CONTRATADO_TP', 'DE');

-- CreateEnum
CREATE TYPE "TipoAmbiente" AS ENUM ('TEORIA', 'LABORATORIO');

-- CreateEnum
CREATE TYPE "EstadoOperativo" AS ENUM ('HABILITADO', 'MANTENIMIENTO');

-- CreateEnum
CREATE TYPE "FasePeriodo" AS ENUM ('PLANIFICACION', 'RECOLECCION_DISPONIBILIDAD', 'PROGRAMACION', 'MATRICULA', 'RECTIFICACION', 'EN_CURSO', 'CERRADO');

-- CreateEnum
CREATE TYPE "EstadoSeccion" AS ENUM ('PROPUESTA', 'ASIGNADA', 'HABILITADA', 'CERRADA');

-- CreateEnum
CREATE TYPE "DiaSemana" AS ENUM ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO');

-- CreateEnum
CREATE TYPE "TipoSesion" AS ENUM ('TEORIA', 'LABORATORIO');

-- CreateEnum
CREATE TYPE "CondicionAcademica" AS ENUM ('REGULAR', 'OBSERVADO', 'INVICTO');

-- CreateEnum
CREATE TYPE "EstadoAprobacion" AS ENUM ('APROBADO', 'DESAPROBADO', 'CONVALIDADO');

-- CreateEnum
CREATE TYPE "EstadoMatricula" AS ENUM ('PRELIMINAR', 'OFICIALIZADA');

-- CreateEnum
CREATE TYPE "EstadoDetalle" AS ENUM ('MATRICULADO', 'CAMBIO_SECCION', 'RETIRADO', 'INCORPORADO');

-- CreateTable
CREATE TABLE "plan_estudio" (
    "id_plan" SERIAL NOT NULL,
    "codigo_plan" TEXT NOT NULL,
    "anio_vigencia" INTEGER NOT NULL,
    "estado" "EstadoPlan" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "plan_estudio_pkey" PRIMARY KEY ("id_plan")
);

-- CreateTable
CREATE TABLE "curso" (
    "id_curso" SERIAL NOT NULL,
    "id_plan" INTEGER NOT NULL,
    "codigo_curso" TEXT NOT NULL,
    "nombre_curso" TEXT NOT NULL,
    "creditos" INTEGER NOT NULL,
    "ciclo_nivel" INTEGER NOT NULL,
    "tipo_curso" "TipoCurso" NOT NULL DEFAULT 'OBLIGATORIO',
    "horas_teoria" INTEGER NOT NULL DEFAULT 2,
    "horas_laboratorio" INTEGER NOT NULL DEFAULT 2,

    CONSTRAINT "curso_pkey" PRIMARY KEY ("id_curso")
);

-- CreateTable
CREATE TABLE "prerrequisito" (
    "id_prerrequisito" SERIAL NOT NULL,
    "id_curso" INTEGER NOT NULL,
    "id_curso_requisito" INTEGER NOT NULL,

    CONSTRAINT "prerrequisito_pkey" PRIMARY KEY ("id_prerrequisito")
);

-- CreateTable
CREATE TABLE "periodo_academico" (
    "id_periodo" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "fase" "FasePeriodo" NOT NULL DEFAULT 'PLANIFICACION',
    "es_actual" BOOLEAN NOT NULL DEFAULT false,
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE NOT NULL,
    "creditos_minimos" INTEGER NOT NULL DEFAULT 12,
    "creditos_maximos" INTEGER NOT NULL DEFAULT 22,
    "alumnos_por_seccion" INTEGER NOT NULL DEFAULT 35,

    CONSTRAINT "periodo_academico_pkey" PRIMARY KEY ("id_periodo")
);

-- CreateTable
CREATE TABLE "docente" (
    "id_docente" SERIAL NOT NULL,
    "codigo_docente" TEXT NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "correo_institucional" TEXT NOT NULL,
    "tipo_contrato" "TipoContrato" NOT NULL,
    "max_horas_lectivas" INTEGER NOT NULL,

    CONSTRAINT "docente_pkey" PRIMARY KEY ("id_docente")
);

-- CreateTable
CREATE TABLE "disponibilidad_docente" (
    "id_disponibilidad" SERIAL NOT NULL,
    "id_docente" INTEGER NOT NULL,
    "id_periodo" INTEGER NOT NULL,
    "dia_semana" "DiaSemana" NOT NULL,
    "hora_inicio" INTEGER NOT NULL,
    "hora_fin" INTEGER NOT NULL,

    CONSTRAINT "disponibilidad_docente_pkey" PRIMARY KEY ("id_disponibilidad")
);

-- CreateTable
CREATE TABLE "preferencia_docente" (
    "id_preferencia" SERIAL NOT NULL,
    "id_docente" INTEGER NOT NULL,
    "id_curso" INTEGER NOT NULL,
    "id_periodo" INTEGER NOT NULL,

    CONSTRAINT "preferencia_docente_pkey" PRIMARY KEY ("id_preferencia")
);

-- CreateTable
CREATE TABLE "aula" (
    "id_aula" SERIAL NOT NULL,
    "pabellon" TEXT NOT NULL,
    "numero_aula" TEXT NOT NULL,
    "aforo_maximo" INTEGER NOT NULL,
    "tipo_ambiente" "TipoAmbiente" NOT NULL,
    "estado_operativo" "EstadoOperativo" NOT NULL DEFAULT 'HABILITADO',
    "equipamiento" TEXT,

    CONSTRAINT "aula_pkey" PRIMARY KEY ("id_aula")
);

-- CreateTable
CREATE TABLE "seccion" (
    "id_seccion" SERIAL NOT NULL,
    "id_curso" INTEGER NOT NULL,
    "id_docente" INTEGER,
    "id_periodo" INTEGER NOT NULL,
    "codigo_seccion" TEXT NOT NULL,
    "vacantes_totales" INTEGER NOT NULL,
    "vacantes_ocupadas" INTEGER NOT NULL DEFAULT 0,
    "estado" "EstadoSeccion" NOT NULL DEFAULT 'PROPUESTA',

    CONSTRAINT "seccion_pkey" PRIMARY KEY ("id_seccion")
);

-- CreateTable
CREATE TABLE "horario_clase" (
    "id_horario" SERIAL NOT NULL,
    "id_seccion" INTEGER NOT NULL,
    "id_aula" INTEGER,
    "dia_semana" "DiaSemana" NOT NULL,
    "hora_inicio" INTEGER NOT NULL,
    "hora_fin" INTEGER NOT NULL,
    "tipo_sesion" "TipoSesion" NOT NULL,

    CONSTRAINT "horario_clase_pkey" PRIMARY KEY ("id_horario")
);

-- CreateTable
CREATE TABLE "estudiante" (
    "id_estudiante" SERIAL NOT NULL,
    "id_plan" INTEGER NOT NULL,
    "codigo_estudiante" TEXT NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "correo_institucional" TEXT NOT NULL,
    "condicion_academica" "CondicionAcademica" NOT NULL DEFAULT 'REGULAR',
    "promedio_ponderado" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "estudiante_pkey" PRIMARY KEY ("id_estudiante")
);

-- CreateTable
CREATE TABLE "historial_academico" (
    "id_historial" SERIAL NOT NULL,
    "id_estudiante" INTEGER NOT NULL,
    "id_curso" INTEGER NOT NULL,
    "id_periodo" INTEGER NOT NULL,
    "nota_final" DOUBLE PRECISION NOT NULL,
    "estado_aprobacion" "EstadoAprobacion" NOT NULL,

    CONSTRAINT "historial_academico_pkey" PRIMARY KEY ("id_historial")
);

-- CreateTable
CREATE TABLE "matricula" (
    "id_matricula" SERIAL NOT NULL,
    "id_estudiante" INTEGER NOT NULL,
    "id_periodo" INTEGER NOT NULL,
    "fecha_registro" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total_creditos" INTEGER NOT NULL DEFAULT 0,
    "estado_matricula" "EstadoMatricula" NOT NULL DEFAULT 'PRELIMINAR',

    CONSTRAINT "matricula_pkey" PRIMARY KEY ("id_matricula")
);

-- CreateTable
CREATE TABLE "detalle_matricula" (
    "id_detalle" SERIAL NOT NULL,
    "id_matricula" INTEGER NOT NULL,
    "id_seccion" INTEGER NOT NULL,
    "fecha_transaccion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "EstadoDetalle" NOT NULL,
    "id_seccion_origen_permuta" INTEGER,

    CONSTRAINT "detalle_matricula_pkey" PRIMARY KEY ("id_detalle")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id_usuario" SERIAL NOT NULL,
    "correo" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "nombre" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "id_estudiante" INTEGER,
    "id_docente" INTEGER,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id_auditoria" SERIAL NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id_usuario" INTEGER,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "id_entidad" INTEGER,
    "detalle" JSONB,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id_auditoria")
);

-- CreateIndex
CREATE UNIQUE INDEX "plan_estudio_codigo_plan_key" ON "plan_estudio"("codigo_plan");

-- CreateIndex
CREATE UNIQUE INDEX "curso_id_plan_codigo_curso_key" ON "curso"("id_plan", "codigo_curso");

-- CreateIndex
CREATE UNIQUE INDEX "prerrequisito_id_curso_id_curso_requisito_key" ON "prerrequisito"("id_curso", "id_curso_requisito");

-- CreateIndex
CREATE UNIQUE INDEX "periodo_academico_codigo_key" ON "periodo_academico"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "docente_codigo_docente_key" ON "docente"("codigo_docente");

-- CreateIndex
CREATE UNIQUE INDEX "docente_correo_institucional_key" ON "docente"("correo_institucional");

-- CreateIndex
CREATE INDEX "disponibilidad_docente_id_docente_id_periodo_idx" ON "disponibilidad_docente"("id_docente", "id_periodo");

-- CreateIndex
CREATE UNIQUE INDEX "preferencia_docente_id_docente_id_curso_id_periodo_key" ON "preferencia_docente"("id_docente", "id_curso", "id_periodo");

-- CreateIndex
CREATE UNIQUE INDEX "aula_pabellon_numero_aula_key" ON "aula"("pabellon", "numero_aula");

-- CreateIndex
CREATE INDEX "seccion_id_periodo_estado_idx" ON "seccion"("id_periodo", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "seccion_id_curso_id_periodo_codigo_seccion_key" ON "seccion"("id_curso", "id_periodo", "codigo_seccion");

-- CreateIndex
CREATE INDEX "horario_clase_id_aula_dia_semana_idx" ON "horario_clase"("id_aula", "dia_semana");

-- CreateIndex
CREATE UNIQUE INDEX "estudiante_codigo_estudiante_key" ON "estudiante"("codigo_estudiante");

-- CreateIndex
CREATE UNIQUE INDEX "estudiante_correo_institucional_key" ON "estudiante"("correo_institucional");

-- CreateIndex
CREATE UNIQUE INDEX "historial_academico_id_estudiante_id_curso_id_periodo_key" ON "historial_academico"("id_estudiante", "id_curso", "id_periodo");

-- CreateIndex
CREATE UNIQUE INDEX "matricula_id_estudiante_id_periodo_key" ON "matricula"("id_estudiante", "id_periodo");

-- CreateIndex
CREATE INDEX "detalle_matricula_id_seccion_estado_idx" ON "detalle_matricula"("id_seccion", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_correo_key" ON "usuario"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_id_estudiante_key" ON "usuario"("id_estudiante");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_id_docente_key" ON "usuario"("id_docente");

-- CreateIndex
CREATE INDEX "auditoria_entidad_id_entidad_idx" ON "auditoria"("entidad", "id_entidad");

-- AddForeignKey
ALTER TABLE "curso" ADD CONSTRAINT "curso_id_plan_fkey" FOREIGN KEY ("id_plan") REFERENCES "plan_estudio"("id_plan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prerrequisito" ADD CONSTRAINT "prerrequisito_id_curso_fkey" FOREIGN KEY ("id_curso") REFERENCES "curso"("id_curso") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prerrequisito" ADD CONSTRAINT "prerrequisito_id_curso_requisito_fkey" FOREIGN KEY ("id_curso_requisito") REFERENCES "curso"("id_curso") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disponibilidad_docente" ADD CONSTRAINT "disponibilidad_docente_id_docente_fkey" FOREIGN KEY ("id_docente") REFERENCES "docente"("id_docente") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disponibilidad_docente" ADD CONSTRAINT "disponibilidad_docente_id_periodo_fkey" FOREIGN KEY ("id_periodo") REFERENCES "periodo_academico"("id_periodo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preferencia_docente" ADD CONSTRAINT "preferencia_docente_id_docente_fkey" FOREIGN KEY ("id_docente") REFERENCES "docente"("id_docente") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preferencia_docente" ADD CONSTRAINT "preferencia_docente_id_curso_fkey" FOREIGN KEY ("id_curso") REFERENCES "curso"("id_curso") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preferencia_docente" ADD CONSTRAINT "preferencia_docente_id_periodo_fkey" FOREIGN KEY ("id_periodo") REFERENCES "periodo_academico"("id_periodo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seccion" ADD CONSTRAINT "seccion_id_curso_fkey" FOREIGN KEY ("id_curso") REFERENCES "curso"("id_curso") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seccion" ADD CONSTRAINT "seccion_id_docente_fkey" FOREIGN KEY ("id_docente") REFERENCES "docente"("id_docente") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seccion" ADD CONSTRAINT "seccion_id_periodo_fkey" FOREIGN KEY ("id_periodo") REFERENCES "periodo_academico"("id_periodo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horario_clase" ADD CONSTRAINT "horario_clase_id_seccion_fkey" FOREIGN KEY ("id_seccion") REFERENCES "seccion"("id_seccion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horario_clase" ADD CONSTRAINT "horario_clase_id_aula_fkey" FOREIGN KEY ("id_aula") REFERENCES "aula"("id_aula") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estudiante" ADD CONSTRAINT "estudiante_id_plan_fkey" FOREIGN KEY ("id_plan") REFERENCES "plan_estudio"("id_plan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_academico" ADD CONSTRAINT "historial_academico_id_estudiante_fkey" FOREIGN KEY ("id_estudiante") REFERENCES "estudiante"("id_estudiante") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_academico" ADD CONSTRAINT "historial_academico_id_curso_fkey" FOREIGN KEY ("id_curso") REFERENCES "curso"("id_curso") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_academico" ADD CONSTRAINT "historial_academico_id_periodo_fkey" FOREIGN KEY ("id_periodo") REFERENCES "periodo_academico"("id_periodo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matricula" ADD CONSTRAINT "matricula_id_estudiante_fkey" FOREIGN KEY ("id_estudiante") REFERENCES "estudiante"("id_estudiante") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matricula" ADD CONSTRAINT "matricula_id_periodo_fkey" FOREIGN KEY ("id_periodo") REFERENCES "periodo_academico"("id_periodo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalle_matricula" ADD CONSTRAINT "detalle_matricula_id_matricula_fkey" FOREIGN KEY ("id_matricula") REFERENCES "matricula"("id_matricula") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalle_matricula" ADD CONSTRAINT "detalle_matricula_id_seccion_fkey" FOREIGN KEY ("id_seccion") REFERENCES "seccion"("id_seccion") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalle_matricula" ADD CONSTRAINT "detalle_matricula_id_seccion_origen_permuta_fkey" FOREIGN KEY ("id_seccion_origen_permuta") REFERENCES "seccion"("id_seccion") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_id_estudiante_fkey" FOREIGN KEY ("id_estudiante") REFERENCES "estudiante"("id_estudiante") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_id_docente_fkey" FOREIGN KEY ("id_docente") REFERENCES "docente"("id_docente") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;
