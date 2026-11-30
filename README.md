# ERP Académico FISI-UNMSM (MVP)

[![CI](https://github.com/Alexoo16/proyecto-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/Alexoo16/proyecto-erp/actions/workflows/ci.yml)

Prototipo funcional del ERP académico modular descrito en el informe del Grupo 4:
matrícula y rectificación, gestión docente e infraestructura sobre un único esquema
relacional. No incluye componentes financieros.

## Requisitos

- Node.js 22 o superior
- Docker Desktop (para PostgreSQL)

## Inicio rápido con Docker (sin instalar Node.js)

```bash
git clone https://github.com/Alexoo16/proyecto-erp.git && cd proyecto-erp
cp .env.example .env          # define SESSION_SECRET
docker compose --profile app up -d --build
docker compose --profile app run --rm herramientas npm run demo:escenario -- planificacion
```

La app queda en http://localhost:3000. La guía completa (Docker, servidor con https, Vercel + Neon,
variables, respaldos y solución de problemas) está en **[docs/despliegue.md](docs/despliegue.md)**.

## Puesta en marcha para desarrollo

```bash
cp .env.example .env          # luego genera SESSION_SECRET con el comando que indica el archivo
npm install                   # también genera el cliente de Prisma
npm run db:up                 # PostgreSQL 17 en localhost:5433
npm run db:migrate            # crea las tablas y las restricciones de negocio
npm run db:seed               # carga los datos de prueba
npm run dev                   # http://localhost:3000
```

Para volver al estado inicial en cualquier momento: `npm run db:reset` (borra todo y vuelve a cargar el seed).

## Preparar la demo

Un comando deja la base de datos en la fase que quieras mostrar. Siempre parte de cero y avanza con la misma
lógica que la aplicación (demanda, franjas, asignación docente, aulas y matrícula transaccional):

```bash
npm run demo:escenario -- planificacion   # inicio: nada aprobado todavía
npm run demo:escenario -- recoleccion     # oferta aprobada; el docente demo declara en vivo
npm run demo:escenario -- programacion    # 52 secciones con docente
npm run demo:escenario -- matricula       # aulas asignadas y ~115 alumnos matriculados; la estudiante demo no
npm run demo:escenario -- rectificacion   # ~180 alumnos matriculados, incluida la estudiante demo
```

Tarda unos 10 segundos. Si algo falla durante la sustentación, se salta a la fase siguiente con este comando.
El guion paso a paso está en [`docs/guion-sustentacion.md`](docs/guion-sustentacion.md).

## Cuentas de demostración

Todas usan la contraseña `fisi2027` (definida en `prisma/seed.ts`). Con `DEMO_LOGIN="1"` en `.env`,
la pantalla de ingreso muestra además un botón de acceso rápido por rol.

| Rol | Correo |
|---|---|
| Estudiante | estudiante@unmsm.edu.pe |
| Docente | docente@unmsm.edu.pe |
| Director de Departamento | departamento@unmsm.edu.pe |
| Director de Escuela | escuela@unmsm.edu.pe |
| Administrador del Sistema | admin@unmsm.edu.pe |

Cada docente y estudiante del padrón también puede ingresar con su propio correo.
Las cuentas creadas desde «Docentes y alumnos» usan su código como contraseña inicial.

## Fases del periodo

El periodo vigente avanza de una fase a la siguiente desde «Periodo y calendario». Cada avance
exige requisitos: por ejemplo, no se puede abrir la matrícula si hay secciones sin docente o sin aula
(RN-02). Retroceder siempre está permitido y queda registrado en la auditoría.

## Datos de prueba

- Plan 2018 con 36 cursos (ciclos 1 a 6) y su grafo de prerrequisitos.
- 20 aulas y laboratorios en 3 pabellones (uno en mantenimiento, el Lab Redes con aforo 25).
- 20 docentes con contrato NOMBRADO_TC (20 h), DE (16 h) o CONTRATADO_TP (10 h).
- 205 estudiantes en 5 cohortes, con historial simulado de 2025-I a 2026-II (notas de 0 a 20, se aprueba con 11).
- Periodo vigente **2027-I** en fase de planificación.
- Disponibilidad y cursos afines ya declarados por 19 docentes; el docente de demostración (D1001) la declara en vivo.

## Stack

| Capa | Tecnología |
|---|---|
| Presentación | Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui (Base UI) |
| Lógica de negocio | Server Actions + capa de acceso a datos (`src/lib/dal.ts`) |
| Datos | PostgreSQL 17, Prisma 7 (adaptador `pg`) |
| Sesión | Cookie firmada con `jose` (HS256), contraseñas con `bcryptjs` |

## Estructura

```
Dockerfile                         imágenes «produccion» (app) y «herramientas» (CLI y scripts)
docker-compose.yml                 db (desarrollo) · perfil app: db + migraciones + aplicación
.github/workflows/ci.yml           integración continua
prisma/
  schema.prisma                    MER del informe (nombres de tablas y columnas idénticos)
  migrations/*_restricciones_negocio/  CHECK, EXCLUDE y triggers de las reglas RN-xx
  seed.ts                          datos de prueba
scripts/
  escenario-demo.ts                lleva la base de datos a cualquier fase para la demo
  prueba-concurrencia.ts           N matrículas simultáneas por la última vacante
docs/
  despliegue.md                    guía de despliegue completa
  guion-sustentacion.md            guion de la presentación
src/
  lib/demanda.ts, horarios.ts      proyección de demanda (SQL) y propuesta de franjas
  lib/asignacion.ts, aulas.ts      asignación docente y de aulas (lógica pura)
  lib/matricula.ts, rectificacion.ts  transacciones con bloqueo de filas (CU-ACA-01, 02)
  proxy.ts                         redirección optimista según sesión y rol
  lib/navegacion.ts                mapa de pantallas P-xx → casos de uso, reglas y roles
  lib/dal.ts                       verificación de sesión y rol cerca de los datos
  lib/session.ts                   creación y lectura de la cookie de sesión
  lib/auditoria.ts                 registro de operaciones (RN-07)
  app/login/                       ingreso y cierre de sesión
  app/(erp)/                       pantallas autenticadas, una carpeta por ruta
  app/cartelera/                   cartelera digital pública (CU-INF-03)
```

## Reglas que impone la base de datos

Aunque la interfaz falle, PostgreSQL rechaza:

| Regla | Mecanismo |
|---|---|
| RI-01 Ciclos en prerrequisitos | trigger con consulta recursiva |
| RN-02 Sección habilitada sin docente, horario o aula | `CHECK` + trigger |
| RN-03 Vacantes mayores al aforo del aula, o aula en mantenimiento | trigger |
| RN-04 Dos sesiones en la misma aula a la misma hora | `EXCLUDE USING gist` sobre rangos de minutos |
| RN-05 Sobrecupo (`vacantes_ocupadas > vacantes_totales`) | `CHECK` |
| Franjas de disponibilidad solapadas de un docente | `EXCLUDE USING gist` |
| Aula duplicada (pabellón + número) | `UNIQUE` |
| Aula en uso pasada a mantenimiento, o con aforo reducido por debajo de sus vacantes | trigger |

## Ajustes al modelo del informe

- `periodo_academico` es una entidad con fase (planificación → disponibilidad → programación →
  matrícula → rectificación → en curso → cerrado) y parámetros de créditos y alumnos por sección.
- Se agregan `usuario` (RNF-05), `auditoria` (RN-07) y `preferencia_docente` (CU-DOC-01).
- `seccion.estado`: PROPUESTA → ASIGNADA → HABILITADA → CERRADA.
- Las franjas de una sección se definen al crearla (`horario_clase.id_aula` vacío); M2 asigna el
  docente y M3 solo asigna el aula. Así se rompe la dependencia circular entre CU-DOC-02 y CU-INF-02.
- Las horas se guardan en minutos desde las 00:00 (480 = 08:00).

## Recorrido de la demo

1. **Director de Escuela → Proyección de demanda:** revisa alumnos aptos y repitentes por curso, ajusta las
   secciones y aprueba la oferta. Se generan las secciones con franjas propuestas sin cruces dentro de cada ciclo.
2. **Director de Escuela → Periodo y calendario:** avanza a «Recolección de disponibilidad».
3. **Docente → Mi disponibilidad:** marca sus franjas en la grilla (debe cubrir su tope contractual, CU-DOC-01 FA-1)
   y sus cursos afines.
4. **Director de Departamento → Asignación docente:** ve los candidatos de cada sección ordenados por afinidad y
   carga, con el motivo de cada incompatibilidad (fuera de disponibilidad, cruce, tope). Puede asignar uno por uno o
   usar «Asignar automáticamente».
5. Con todas las secciones asignadas, el periodo puede avanzar a «Programación de aulas» (RN-02).
6. **Director de Escuela → Programación de aulas:** cada sesión recibe un ambiente del tipo requerido con aforo
   suficiente y sin colisiones (RN-03, RN-04). Al elegir un aula se ven los motivos de las no aptas; si ninguna sirve,
   el sistema sugiere desdoblar o usar el Aula Magna (FA-1). «Asignar aulas automáticamente» prioriza el laboratorio
   de la especialidad y el menor aforo suficiente. Las secciones completas pasan a HABILITADA.
7. **Cartelera digital (pública, `/cartelera`):** muestra por día las clases habilitadas con docente, pabellón y aula;
   se refresca sola cada 15 s, marca las clases en curso y tiene un modo para pantallas (`/cartelera?modo=tv`).
8. **Director de Escuela → Periodo:** avanza a «Matrícula regular» (exige todas las secciones habilitadas).
9. **Estudiante → Matrícula regular:** ve solo los cursos cuyos prerrequisitos aprobó (RN-01), con docente, horario,
   aula y vacantes libres en vivo. El carrito marca cruces (RN-04, FA-1) y el tope de créditos (RN-06, FA-3) antes de
   confirmar. La confirmación es una transacción con bloqueo de filas (FA-2 si otro tomó la última vacante).
10. **Estudiante → Mi horario y aulas:** cronograma semanal con curso, sección, docente, tipo de sesión, pabellón y aula;
    vista de lista e impresión/PDF.
11. **Director de Escuela → Periodo:** avanza a «Rectificación».
12. **Estudiante → Rectificación:** cambia de sección (atómico; si el destino no tiene cupo conserva la suya, FA-1),
    retira asignaturas (no puede quedar bajo el mínimo de créditos, RN-06) o incorpora una nueva con los filtros de la
    matrícula. Cada vacante liberada vuelve de inmediato a la bolsa pública y cada movimiento queda con fecha y hora.
13. **Docente → Mi carga lectiva:** cronograma de cátedra con aulas y padrón en vivo de cada sección (incluye los
    cambios de la rectificación), exportable a CSV para Excel.

## Prueba de concurrencia (RN-05)

```bash
npm run demo:concurrencia                   # SIS101 G1, 50 matrículas simultáneas
npm run demo:concurrencia -- SIS304 G1 80   # otra sección y cantidad
```

Deja la sección con una sola vacante libre y lanza N matrículas simultáneas de estudiantes distintos.
Resultado esperado: una confirmada, N−1 rechazadas con CU-ACA-01 FA-2 y `vacantes_ocupadas = vacantes_totales`.
Al terminar restaura la base de datos (vacantes, fase y matrículas de prueba). Requiere la programación de aulas hecha.

## Despliegue

Resumen; el detalle está en [docs/despliegue.md](docs/despliegue.md):

| Opción | Comando o servicio |
|---|---|
| Sustentación en una laptop, sin internet | `npm run docker:up` (o `npm run build && npm start`) |
| Servidor propio con https | Docker Compose + Caddy como proxy |
| Publicación gratuita | Vercel (app) + Neon (PostgreSQL) |

Cada push a `main` ejecuta la integración continua (`.github/workflows/ci.yml`): lint, compilación,
migraciones, escenario completo de demo, prueba de concurrencia e imagen Docker.

## Fuera del alcance del MVP

- Turnos de matrícula por orden de mérito: todos los alumnos pueden matricularse al abrirse la fase.
- Registro de notas y cierre de actas (F11): el historial viene del seed.
- Edición manual de las franjas de una sección y desdoblamiento automático (FA-1 de CU-INF-02 solo se sugiere).
- Inicio de sesión con las credenciales institucionales de la UNMSM, cambio de contraseña y notificaciones.
- Trámites y recursos humanos (F13, F14) y cualquier componente financiero, excluidos por el informe.

## Plan de sprints

| Sprint | Entregable | Estado |
|---|---|---|
| 0 | Base: proyecto, esquema, restricciones, seed, login por rol, navegación | Hecho |
| 1 | Administración base: aulas, plan y prerrequisitos, padrones, fases del periodo, auditoría | Hecho |
| 2 | Proyección de demanda (P-01), disponibilidad y asignación docente (P-02) | Hecho |
| 3 | Programación de aulas (P-03) y cartelera digital (P-06) | Hecho |
| 4 | Matrícula regular (P-04), ficha horaria y prueba de concurrencia | Hecho |
| 5 | Rectificación (P-05), carga y padrón docente (P-07) | Hecho |
| 6 | Escenarios de demo, pulido, preparación del despliegue y guion | Hecho |
