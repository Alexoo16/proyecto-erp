-- Reglas de negocio impuestas por la base de datos (cap. 5.7 y 7.4 del informe).
-- Los mensajes empiezan con el código de la regla (RN-xx / RI-xx) para que la
-- aplicación los muestre tal cual al usuario.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ───────────── CURSO y PRERREQUISITO ─────────────
ALTER TABLE curso
  ADD CONSTRAINT ck_curso_creditos CHECK (creditos > 0),
  ADD CONSTRAINT ck_curso_ciclo    CHECK (ciclo_nivel BETWEEN 1 AND 10),
  ADD CONSTRAINT ck_curso_horas    CHECK (horas_teoria >= 0 AND horas_laboratorio >= 0
                                          AND horas_teoria + horas_laboratorio > 0);

ALTER TABLE prerrequisito
  ADD CONSTRAINT ck_prerrequisito_no_reflexivo CHECK (id_curso <> id_curso_requisito);

-- CU-ADM-01 FA-1: rechaza dependencias circulares en el grafo de prerrequisitos.
CREATE FUNCTION fn_prerrequisito_sin_ciclos() RETURNS trigger AS $$
BEGIN
  IF EXISTS (
    WITH RECURSIVE cadena(id) AS (
      SELECT NEW.id_curso_requisito
      UNION
      SELECT p.id_curso_requisito
        FROM prerrequisito p JOIN cadena c ON p.id_curso = c.id
    )
    SELECT 1 FROM cadena WHERE id = NEW.id_curso
  ) THEN
    RAISE EXCEPTION 'RI-01: la relación crea un ciclo en el grafo de prerrequisitos';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER tg_prerrequisito_sin_ciclos
  BEFORE INSERT OR UPDATE ON prerrequisito
  FOR EACH ROW EXECUTE FUNCTION fn_prerrequisito_sin_ciclos();

-- ───────────── PERIODO_ACADEMICO ─────────────
ALTER TABLE periodo_academico
  ADD CONSTRAINT ck_periodo_fechas   CHECK (fecha_inicio < fecha_fin),
  ADD CONSTRAINT ck_periodo_creditos CHECK (creditos_minimos > 0 AND creditos_minimos <= creditos_maximos),
  ADD CONSTRAINT ck_periodo_ratio    CHECK (alumnos_por_seccion > 0);

-- Solo un periodo puede ser el vigente.
CREATE UNIQUE INDEX ux_periodo_actual ON periodo_academico (es_actual) WHERE es_actual;

-- ───────────── DOCENTE y DISPONIBILIDAD ─────────────
ALTER TABLE docente
  ADD CONSTRAINT ck_docente_horas CHECK (max_horas_lectivas > 0);

ALTER TABLE disponibilidad_docente
  ADD CONSTRAINT ck_disponibilidad_rango CHECK (hora_inicio >= 0 AND hora_fin <= 1440 AND hora_inicio < hora_fin),
  -- Sin franjas solapadas para el mismo docente en el mismo periodo (cap. 7.4).
  ADD CONSTRAINT ex_disponibilidad_solape EXCLUDE USING gist (
    id_docente WITH =, id_periodo WITH =, dia_semana WITH =,
    int4range(hora_inicio, hora_fin) WITH &&
  );

-- ───────────── AULA ─────────────
ALTER TABLE aula
  ADD CONSTRAINT ck_aula_aforo CHECK (aforo_maximo > 0);

-- ───────────── SECCION ─────────────
ALTER TABLE seccion
  ADD CONSTRAINT ck_seccion_vacantes CHECK (vacantes_totales > 0
                                            AND vacantes_ocupadas >= 0
                                            AND vacantes_ocupadas <= vacantes_totales),
  -- RN-02: ninguna sección asignada o habilitada sin docente.
  ADD CONSTRAINT ck_seccion_docente CHECK (estado IN ('PROPUESTA', 'CERRADA') OR id_docente IS NOT NULL);

-- RN-02 / CU-INF-02: para habilitar, cada sesión debe tener aula.
CREATE FUNCTION fn_seccion_habilitable() RETURNS trigger AS $$
BEGIN
  IF NEW.estado = 'HABILITADA' AND OLD.estado IS DISTINCT FROM 'HABILITADA' THEN
    IF NEW.id_docente IS NULL THEN
      RAISE EXCEPTION 'RN-02: la sección no tiene docente asignado';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM horario_clase WHERE id_seccion = NEW.id_seccion) THEN
      RAISE EXCEPTION 'RN-02: la sección no tiene horario programado';
    END IF;
    IF EXISTS (SELECT 1 FROM horario_clase WHERE id_seccion = NEW.id_seccion AND id_aula IS NULL) THEN
      RAISE EXCEPTION 'RN-02: hay sesiones de la sección sin aula asignada';
    END IF;
  END IF;
  -- RN-03: no se pueden ampliar vacantes por encima del aforo de sus aulas.
  IF NEW.vacantes_totales > OLD.vacantes_totales AND EXISTS (
    SELECT 1 FROM horario_clase h JOIN aula a ON a.id_aula = h.id_aula
     WHERE h.id_seccion = NEW.id_seccion AND a.aforo_maximo < NEW.vacantes_totales
  ) THEN
    RAISE EXCEPTION 'RN-03: las vacantes superan el aforo de un aula asignada';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER tg_seccion_habilitable
  BEFORE UPDATE ON seccion
  FOR EACH ROW EXECUTE FUNCTION fn_seccion_habilitable();

-- ───────────── HORARIO_CLASE ─────────────
ALTER TABLE horario_clase
  ADD CONSTRAINT ck_horario_rango CHECK (hora_inicio >= 0 AND hora_fin <= 1440 AND hora_inicio < hora_fin),
  -- RN-04 aplicado al espacio: un aula no puede tener dos sesiones que se crucen.
  ADD CONSTRAINT ex_horario_aula_solape EXCLUDE USING gist (
    id_aula WITH =, dia_semana WITH =,
    int4range(hora_inicio, hora_fin) WITH &&
  ) WHERE (id_aula IS NOT NULL);

-- RN-03: VacantesTotales <= AforoAula, y el aula debe estar operativa.
CREATE FUNCTION fn_horario_aforo() RETURNS trigger AS $$
DECLARE
  v_aforo  int;
  v_estado "EstadoOperativo";
  v_vac    int;
BEGIN
  IF NEW.id_aula IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT aforo_maximo, estado_operativo INTO v_aforo, v_estado FROM aula WHERE id_aula = NEW.id_aula;
  SELECT vacantes_totales INTO v_vac FROM seccion WHERE id_seccion = NEW.id_seccion;
  IF v_estado <> 'HABILITADO' THEN
    RAISE EXCEPTION 'CU-ADM-02: el aula está en mantenimiento';
  END IF;
  IF v_aforo < v_vac THEN
    RAISE EXCEPTION 'RN-03: el aforo del aula (%) es menor que las vacantes de la sección (%)', v_aforo, v_vac;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER tg_horario_aforo
  BEFORE INSERT OR UPDATE OF id_aula, id_seccion ON horario_clase
  FOR EACH ROW EXECUTE FUNCTION fn_horario_aforo();

-- ───────────── ESTUDIANTE, HISTORIAL y MATRÍCULA ─────────────
ALTER TABLE estudiante
  ADD CONSTRAINT ck_estudiante_promedio CHECK (promedio_ponderado BETWEEN 0 AND 20);

ALTER TABLE historial_academico
  ADD CONSTRAINT ck_historial_nota CHECK (nota_final BETWEEN 0 AND 20);

ALTER TABLE matricula
  ADD CONSTRAINT ck_matricula_creditos CHECK (total_creditos >= 0);

-- Un alumno no puede tener dos inscripciones activas en la misma sección.
CREATE UNIQUE INDEX ux_detalle_activo ON detalle_matricula (id_matricula, id_seccion)
  WHERE estado IN ('MATRICULADO', 'INCORPORADO');
