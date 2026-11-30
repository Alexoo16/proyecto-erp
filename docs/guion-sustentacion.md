# Guion de la sustentación · ERP Académico FISI

Duración objetivo: **15 minutos de demo + 5 de preguntas.** El recorrido sigue los cinco macroprocesos del
informe (cap. 5.4). En cada paso se dice qué regla de negocio se está demostrando, porque eso es lo que
conecta el prototipo con el MER, la matriz CRUD y los casos de uso.

Reparto sugerido (según los roles del cap. 2.2):

| Tramo | Expone | Minutos |
|---|---|---|
| Problema y arquitectura | Líder de proyecto | 2 |
| M1 Demanda · M2 Carga docente | Analista funcional | 4 |
| M3 Aulas y cartelera | Planificador de infraestructura y pruebas | 3 |
| M4 Matrícula · prueba de concurrencia | Arquitecto de datos | 3 |
| M5 Rectificación · padrón · auditoría | Diseñador UX/UI | 3 |

---

## Antes de empezar (15 minutos antes)

- [ ] Docker Desktop abierto y la base de datos arriba: `npm run db:up`
- [ ] Escenario inicial: `npm run demo:escenario -- planificacion`
- [ ] Aplicación en modo producción: `npm run build` y `npm start` (http://localhost:3000)
- [ ] **Ventana 1** (proyector): navegador en `/login`, con zoom al 110 %.
- [ ] **Ventana 2** (ventana privada o segunda pantalla): `/cartelera?modo=tv`, que es pública y no necesita sesión.
- [ ] **Terminal** abierta en la carpeta del proyecto, con letra grande, para la prueba de concurrencia.
- [ ] Cerrar notificaciones del sistema y pestañas ajenas.

Para cambiar de rol se usan los botones de **acceso rápido** de la pantalla de ingreso: «Cerrar sesión» y luego el rol.
El inicio de cada rol muestra un recuadro con **la acción que le toca en la fase actual**; úsenlo como hilo conductor.

---

## 1. Problema y arquitectura · 2 min

**Decir:** «El diagnóstico (Ishikawa) mostró tres síntomas con una sola raíz: no hay una arquitectura de datos
integrada. Matrícula colapsada, secciones sin docente y listas de aulas en papel. El ERP resuelve los tres sobre
un único esquema relacional con las 12 entidades del MER».

**Mostrar** (diapositiva o README): la tabla «Reglas que impone la base de datos».
**Decir:** «Las reglas no viven solo en la pantalla: PostgreSQL rechaza un sobrecupo, un cruce de aula o un
ciclo de prerrequisitos aunque alguien salte la interfaz».

---

## 2. M1 · Proyección de demanda · 2 min (Director de Escuela)

1. Ingresar como **Director de Escuela**. El inicio dice: «Revisa la proyección de demanda y aprueba la oferta».
2. Abrir **Periodo y calendario** e intentar avanzar: está **bloqueado**, porque aún no hay secciones. *(Cada fase exige requisitos.)*
3. Abrir **Proyección de demanda**.
   - **Decir:** «Apto = no aprobó el curso y aprobó todos sus prerrequisitos (RN-01). Se calcula con una sola
     consulta SQL sobre el historial de 205 alumnos; ya no se abren secciones a ciegas».
   - Señalar la columna de **repitentes** y la barra de alumnos aptos.
4. Pulsar **Aprobar oferta y generar secciones**: se crean **52 secciones** con franjas propuestas.
   - **Decir:** «G1 en la mañana, G2 en la tarde; dentro de un mismo ciclo las franjas no se cruzan, y en ninguna
     hora hay más sesiones que aulas disponibles».
5. **Periodo y calendario** → **Avanzar a Recolección de disponibilidad**.

## 3. M2 · Disponibilidad y carga docente · 2 min

1. Ingresar como **Docente** → **Mi disponibilidad**.
   - Marcar solo el lunes de 08:00 a 13:00 (arrastrando) y pulsar **Registrar declaración**: se rechaza por
     tener 5 h cuando el contrato exige 20 h (**CU-DOC-01 FA-1**).
   - Marcar también martes, miércoles y jueves de 08:00 a 13:00 (20 h). Como cursos afines, marcar **SIS102** y **SIS201**. Registrar: aparece la **constancia**.
2. Ingresar como **Director de Departamento** → **Asignación docente**.
   - Abrir **SIS102 G1** (lunes y viernes de 10 a 12). El docente demo es afín, pero aparece «**Fuera de su
     disponibilidad: Vie 10:00–12:00**». Pulsar igual **Asignar**: el servidor lo **rechaza**.
   - **Decir:** «Cada candidato muestra por qué no puede: disponibilidad, cruce o tope contractual (CU-DOC-02)».
   - Pulsar **Asignar automáticamente**: **52/52** secciones con docente. Mostrar la tabla **Carga por docente**.
3. Como **Director de Escuela**: **Periodo y calendario** → avanzar a **Programación de aulas** (RN-02 se cumple).

> **Plan B:** `npm run demo:escenario -- programacion`

## 4. M3 · Programación de aulas y cartelera · 3 min (Director de Escuela)

1. **Programación de aulas** → clic en una sesión «Sin aula» de laboratorio.
   - Señalar los motivos: «**Lab Redes: aforo 25 menor que 35 vacantes (RN-03)**», «En mantenimiento» y «Es un aula
     de teoría».
2. Pulsar **Asignar aulas automáticamente**: **91/91** sesiones con aula y **52 secciones habilitadas**.
   - **Decir:** «Prioriza el laboratorio de la especialidad y el menor aforo suficiente; nunca dos clases en la misma aula a la vez: eso lo garantiza un `EXCLUDE` en PostgreSQL».
   - Mostrar la tabla **Uso de ambientes** (OE-04).
3. Pasar a la **Ventana 2** (cartelera TV): ya muestra las clases con pabellón y aula.
4. **Demostrar el tiempo real:** en Programación, abrir una sesión de lunes 08:00, pulsar **Liberar** y reservar
   la **Aula Magna**. En menos de 15 s la cartelera muestra el cambio, sin reimprimir nada.
5. **Periodo y calendario** → avanzar a **Matrícula regular**.

> **Plan B:** `npm run demo:escenario -- matricula` (además deja unos 115 alumnos ya matriculados, con vacantes parcialmente ocupadas).

## 5. M4 · Matrícula y concurrencia · 3 min

1. Ingresar como **Estudiante** → **Matrícula regular**.
   - **Decir:** «Solo ve los cursos que puede llevar (RN-01); los demás están bloqueados por prerrequisitos».
   - Marcar **SIS305 G1** y **SIS404 G1**: ambas se ponen en rojo por el **cruce del lunes de 10 a 12 (RN-04, FA-1)** y
     el botón de confirmar se desactiva.
   - Cambiar SIS404 a **G2** y agregar **SIS304 G1** y **SIS406 G1**: 14 créditos de 22 y vista previa del horario.
   - **Confirmar matrícula**: se abre **Mi horario y aulas**. Mostrar las vistas Semana y Lista, y **Imprimir o guardar PDF**.
2. **Terminal:** `npm run demo:concurrencia`
   - **Decir:** «Dejamos SIS101 G1 con una sola vacante y lanzamos hasta 50 matrículas simultáneas de alumnos
     distintos. El bloqueo de filas (`SELECT … FOR UPDATE`, cap. 8.4) garantiza que gane solo una».
     Resultado: **1 confirmada, el resto con FA-2, 35/35 vacantes**. (Si se llegó con el escenario `matricula`,
     compiten menos alumnos porque muchos ya están matriculados; el resultado es el mismo.)
   - El script restaura la base de datos al terminar.
3. Como **Director de Escuela**: avanzar a **Rectificación**.

> **Plan B:** `npm run demo:escenario -- rectificacion` (la estudiante demo queda matriculada con ese mismo horario).

## 6. M5 · Rectificación, padrón y auditoría · 3 min

1. **Estudiante** → **Rectificación** (créditos actuales: 14).
   - **Retirar SIS304**: el aviso adelanta que quedaría con 10 créditos; al confirmar se **rechaza por RN-06**.
   - **Cambiar sección** de SIS304 a **G2**: la vacante de G1 se libera al instante (CU-ACA-02.1).
   - **Incorporar asignatura** → **SIS604 G1**, que ya no se cruza: 18 créditos.
   - **Retirar SIS305**: ahora sí se permite (15 créditos).
   - Señalar la lista de **Movimientos** con fecha y hora: es una baja lógica, nada se borra (RN-07).
2. **Docente** → **Mi carga lectiva**: cronograma con aulas. Abrir **SIS406 G1**: la estudiante aparece en el
   **padrón en vivo**. Pulsar **Exportar CSV** y abrirlo en Excel.
3. **Administrador** → **Auditoría**: cada paso de la demo, con usuario, rol, fecha y hora.

**Cierre (decir):** «Doce funciones de negocio, cinco macroprocesos y siete reglas institucionales funcionando sobre
un único esquema. Cada pantalla remite a su caso de uso y cada regla, a una restricción verificable».

---

## Trazabilidad para responder preguntas

| Requisito | Pantalla | Dónde se garantiza |
|---|---|---|
| RN-01 Prerrequisitos | Matrícula, Incorporación, Demanda | consulta SQL de aptitud en `src/lib/matricula.ts` |
| RN-02 Docente obligatorio | Periodo, Programación | `CHECK ck_seccion_docente` + trigger `fn_seccion_habilitable` |
| RN-03 Aforo | Programación, Aulas | triggers `fn_horario_aforo` y `fn_aula_en_uso` |
| RN-04 Cruces | Matrícula, Rectificación, Programación | `EXCLUDE ex_horario_aula_solape` + validación en la transacción |
| RN-05 Concurrencia | Matrícula, Rectificación | `SELECT … FOR UPDATE` ordenado + `CHECK ck_seccion_vacantes` |
| RN-06 Créditos | Matrícula, Rectificación, Periodo | validación en la transacción + `CHECK ck_periodo_creditos` |
| RN-07 Trazabilidad | Auditoría, Movimientos | tabla `auditoria` + estados de `detalle_matricula` |
| RNF-05 Roles | Todas | `src/proxy.ts` (optimista) + `requireUsuario()` en cada página y acción |

## Preguntas probables del jurado

- **¿Qué pasa si dos alumnos toman la última vacante a la vez?** Se demostró en vivo: la transacción bloquea la
  fila de la sección; el segundo recibe FA-2 y nada queda a medias.
- **¿Por qué PostgreSQL y no validar solo en la aplicación?** Porque el informe pide integridad en el esquema
  (RNF-01, RNF-02): las restricciones `CHECK`, `EXCLUDE` y los triggers rechazan datos inválidos venga de donde venga.
- **¿Cómo resolvieron que CU-DOC-02 necesita el horario y CU-INF-02 lo crea?** Las franjas se proponen al aprobar
  la oferta (M1); M2 asigna docentes contra esas franjas y M3 solo asigna aulas.
- **¿Qué quedó fuera?** Turnos por orden de mérito, registro de notas y actas, edición manual de franjas,
  autenticación institucional y todo lo financiero (por alcance). Ver el README.
- **¿Escala?** Las consultas críticas son de un solo viaje a la base de datos (la demanda de 205 alumnos tarda unos
  90 ms; 50 matrículas concurrentes, unos 200 ms). Para la FISI real bastaría con índices adicionales y un pool mayor.

## Plan B general

| Si… | Hacer |
|---|---|
| Un paso falla o se demora | `npm run demo:escenario -- <siguiente fase>` y continuar desde ahí (~10 s) |
| La base de datos no responde | `npm run db:up` y repetir el escenario |
| Se cierra el navegador | volver a `/login`; la sesión dura 8 h |
| No hay proyector para la segunda pantalla | abrir la cartelera en otra pestaña |
