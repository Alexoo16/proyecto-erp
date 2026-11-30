-- Sprint 1: mensajes más claros e integridad del inventario de aulas.

-- RI-01 con los códigos de los cursos involucrados.
CREATE OR REPLACE FUNCTION fn_prerrequisito_sin_ciclos() RETURNS trigger AS $$
DECLARE
  v_curso text;
  v_req   text;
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
    SELECT codigo_curso INTO v_curso FROM curso WHERE id_curso = NEW.id_curso;
    SELECT codigo_curso INTO v_req   FROM curso WHERE id_curso = NEW.id_curso_requisito;
    RAISE EXCEPTION 'RI-01: % no puede exigir % porque % ya depende de % (ciclo en el grafo de prerrequisitos)',
      v_curso, v_req, v_req, v_curso;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- CU-ADM-02 FA-2 y RN-03 al modificar un aula que ya tiene clases programadas
-- en secciones no cerradas.
CREATE FUNCTION fn_aula_en_uso() RETURNS trigger AS $$
DECLARE
  v_secciones text;
BEGIN
  IF NEW.estado_operativo = 'MANTENIMIENTO' AND OLD.estado_operativo <> 'MANTENIMIENTO' THEN
    SELECT string_agg(DISTINCT c.codigo_curso || ' ' || s.codigo_seccion, ', ')
      INTO v_secciones
      FROM horario_clase h
      JOIN seccion s ON s.id_seccion = h.id_seccion
      JOIN curso c   ON c.id_curso = s.id_curso
     WHERE h.id_aula = NEW.id_aula AND s.estado <> 'CERRADA';
    IF v_secciones IS NOT NULL THEN
      RAISE EXCEPTION 'CU-ADM-02: el aula tiene clases programadas (%). Reubica esas secciones antes de pasarla a mantenimiento', v_secciones;
    END IF;
  END IF;

  IF NEW.aforo_maximo < OLD.aforo_maximo THEN
    SELECT string_agg(DISTINCT c.codigo_curso || ' ' || s.codigo_seccion || ' (' || s.vacantes_totales || ')', ', ')
      INTO v_secciones
      FROM horario_clase h
      JOIN seccion s ON s.id_seccion = h.id_seccion
      JOIN curso c   ON c.id_curso = s.id_curso
     WHERE h.id_aula = NEW.id_aula AND s.estado <> 'CERRADA'
       AND s.vacantes_totales > NEW.aforo_maximo;
    IF v_secciones IS NOT NULL THEN
      RAISE EXCEPTION 'RN-03: el nuevo aforo (%) es menor que las vacantes de secciones programadas: %', NEW.aforo_maximo, v_secciones;
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER tg_aula_en_uso
  BEFORE UPDATE OF estado_operativo, aforo_maximo ON aula
  FOR EACH ROW EXECUTE FUNCTION fn_aula_en_uso();
