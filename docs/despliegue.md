# Guía de despliegue · ERP Académico FISI

Esta guía cubre todas las formas de poner en marcha el sistema, desde la laptop de desarrollo hasta un
servidor con dominio propio y https.

| Opción | Para qué | Necesitas |
|---|---|---|
| [A. Desarrollo local](#a-desarrollo-local) | Programar y probar cambios | Node.js 22+, Docker Desktop |
| [B. Docker en un equipo](#b-stack-completo-con-docker) | **Sustentación** sin depender de internet | Docker Desktop |
| [C. Servidor propio (VPS)](#c-servidor-propio-con-https) | Dejarlo publicado con dominio y https | Un servidor Linux con Docker |
| [D. Vercel + Neon](#d-vercel--neon) | Publicarlo gratis sin administrar servidores | Cuentas en Vercel y Neon |

---

## Componentes

```
Navegador ──http(s)──▶ app (Next.js 16, puerto 3000) ──SQL──▶ db (PostgreSQL 17)
                                                         ▲
                       herramientas (Prisma CLI + tsx) ──┘  migraciones, seed, escenarios de demo
```

- **app:** interfaz y lógica de negocio (Server Actions). Imagen `produccion` del `Dockerfile`, de unos 420 MB.
- **db:** PostgreSQL 17. Las reglas RN-xx viven también aquí: `CHECK`, `EXCLUDE USING gist` y triggers.
  Las migraciones habilitan la extensión `btree_gist`.
- **herramientas:** imagen con las dependencias completas. Aplica migraciones al iniciar y ejecuta los scripts
  de `scripts/`. No se expone a internet.

## Variables de entorno

Se definen en `.env` (copia de `.env.example`). Docker Compose lee ese mismo archivo.

| Variable | Obligatoria | Valor por defecto | Descripción |
|---|---|---|---|
| `DATABASE_URL` | Sí (local, Vercel) | — | Conexión PostgreSQL. En Docker Compose la arma el propio compose. |
| `SESSION_SECRET` | Sí | — | Clave para firmar la cookie de sesión. Genérala con `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. |
| `POSTGRES_PASSWORD` | No | `erp_dev` | Contraseña de la base de datos en Docker. **Cámbiala en un servidor.** |
| `APP_PORT` | No | `3000` | Puerto del equipo donde se publica la app en Docker. |
| `DEMO_LOGIN` | No | `0` en Docker | `1` muestra botones de acceso rápido por rol en `/login`. Cualquiera con el enlace podría entrar como administrador: úsalo solo en la demo. |
| `COOKIE_SEGURA` | No | `0` en Docker; `1` en producción fuera de Docker | `1` exige https para la cookie de sesión. Usa `0` solo si accedes por http (red local). |

---

## A. Desarrollo local

```bash
git clone https://github.com/Alexoo16/proyecto-erp.git
cd proyecto-erp
cp .env.example .env            # y genera SESSION_SECRET
npm install                     # instala y genera el cliente de Prisma
npm run db:up                   # PostgreSQL en 127.0.0.1:5433
npm run db:migrate              # tablas + restricciones de negocio
npm run db:seed                 # datos de prueba
npm run dev                     # http://localhost:3000
```

Comandos útiles:

| Comando | Qué hace |
|---|---|
| `npm run demo:escenario -- <fase>` | Lleva la base de datos a `planificacion`, `recoleccion`, `programacion`, `matricula` o `rectificacion` |
| `npm run demo:concurrencia` | 50 matrículas simultáneas por la última vacante (debe ganar una) |
| `npm run db:reset` | Borra todo, reaplica migraciones y vuelve a cargar el seed |
| `npm run db:studio` | Explorador visual de la base de datos (Prisma Studio) |
| `npm run build && npm start` | Versión de producción sin Docker |

---

## B. Stack completo con Docker

Todo corre en contenedores: base de datos, migraciones y aplicación. Es la forma recomendada de presentar,
porque no depende del wifi de la universidad.

```bash
cp .env.example .env            # define al menos SESSION_SECRET; para la demo agrega DEMO_LOGIN="1"
npm run docker:up               # = docker compose --profile app up -d --build
```

La primera construcción tarda unos minutos. Al terminar:

1. El contenedor `herramientas` aplica las migraciones y termina.
2. `app` queda disponible en **http://localhost:3000** (o en `APP_PORT`).

Para cargar datos o preparar la demo (también desde contenedor, sin Node.js instalado en el equipo):

```bash
docker compose --profile app run --rm herramientas npm run demo:escenario -- planificacion
docker compose --profile app run --rm herramientas npm run demo:concurrencia
```

Operación diaria:

| Acción | Comando |
|---|---|
| Ver estado | `docker compose --profile app ps` |
| Ver registros de la app | `npm run docker:logs` |
| Actualizar a una nueva versión | `git pull` y luego `npm run docker:up` (reconstruye y migra) |
| Detener sin perder datos | `npm run docker:down` |
| Borrar también los datos | `docker compose --profile app down -v` |
| Respaldo | `docker exec erp-fisi-db pg_dump -U erp -d erp_fisi > respaldo.sql` |
| Restaurar respaldo | `docker exec -i erp-fisi-db psql -U erp -d erp_fisi < respaldo.sql` |

**Abrirlo desde otros equipos de la red** (por ejemplo, la cartelera en una pantalla): usa
`http://<IP del equipo>:3000`. Con `COOKIE_SEGURA=0` (valor por defecto en Docker) el inicio de sesión funciona por http.
La cartelera (`/cartelera?modo=tv`) es pública y no necesita sesión.

> **Desarrollo y Docker a la vez:** `npm run db:up` levanta solo el servicio `db`. El perfil `app` agrega la
> aplicación y las herramientas sin interferir. Si ya corre `npm run dev` en el puerto 3000, usa `APP_PORT=3002`.

---

## C. Servidor propio con https

Sirve cualquier servidor Linux con Docker (un VPS, o un servidor de la Unidad de TI de la UNMSM).

1. Instala Docker y el plugin compose, clona el repositorio y crea `.env`:
   ```bash
   SESSION_SECRET="<uno nuevo, largo y aleatorio>"
   POSTGRES_PASSWORD="<contraseña fuerte>"
   COOKIE_SEGURA="1"
   DEMO_LOGIN="0"
   APP_PORT="127.0.0.1:3000"     # solo accesible por el proxy https
   ```
2. `npm run docker:up`, o sin Node.js: `docker compose --profile app up -d --build`.
3. Carga los datos iniciales:
   `docker compose --profile app run --rm herramientas npm run demo:escenario -- planificacion`
4. Pon un proxy con https delante. Con [Caddy](https://caddyserver.com) el certificado es automático:
   ```caddyfile
   erp.tu-dominio.pe {
       reverse_proxy 127.0.0.1:3000
   }
   ```
5. Abre en el cortafuegos solo los puertos 80 y 443. PostgreSQL ya escucha únicamente en `127.0.0.1:5433`.

**Antes de usarlo con personas reales:** cambia las contraseñas de las cuentas de demostración, o no cargues el seed
y crea los usuarios desde «Docentes y alumnos». Programa también respaldos periódicos con `pg_dump`.

---

## D. Vercel + Neon

1. **Base de datos:** crea un proyecto en [Neon](https://neon.tech) (PostgreSQL 17) y copia la cadena de conexión
   (`postgresql://…sslmode=require`).
2. **Migraciones y datos**, desde tu equipo, apuntando a Neon:
   ```bash
   DATABASE_URL="<cadena de Neon>" npm run db:deploy
   DATABASE_URL="<cadena de Neon>" npm run demo:escenario -- planificacion
   ```
   En PowerShell, define la variable antes: `$env:DATABASE_URL="<cadena de Neon>"`.
3. **Aplicación:** en [Vercel](https://vercel.com), «Add New Project» → importa `Alexoo16/proyecto-erp`.
   - Framework: Next.js (se detecta solo). No hay que cambiar los comandos de instalación ni de compilación.
   - Variables: `DATABASE_URL` (Neon), `SESSION_SECRET` (nuevo) y, solo para la demo, `DEMO_LOGIN=1`.
4. Despliega. Cada push a `main` vuelve a desplegar. Si cambias el esquema, ejecuta `npm run db:deploy` contra Neon
   **antes** del push.

> Vercel ignora `NEXT_OUTPUT` y `Dockerfile`; usa su propio empaquetado. En Vercel la cookie siempre viaja por https.

---

## Verificación después de desplegar

- [ ] `/login` carga. Con `DEMO_LOGIN=1` aparecen los cinco botones de rol.
- [ ] Entrar como **Director de Escuela**: el inicio muestra la acción recomendada de la fase.
- [ ] **Periodo y calendario:** el avance está bloqueado si faltan requisitos.
- [ ] `/cartelera` abre sin iniciar sesión.
- [ ] (Docker) `docker compose --profile app run --rm herramientas npm run demo:concurrencia` termina con ✔.
- [ ] **Auditoría** (administrador) registra los inicios de sesión.

## Solución de problemas

| Síntoma | Causa y solución |
|---|---|
| `Define SESSION_SECRET en el archivo .env` | Falta la variable: genérala (ver tabla de variables). |
| Inicio de sesión correcto pero vuelve a `/login` | Accedes por http con cookie segura: usa https o `COOKIE_SEGURA="0"` en una red local. |
| `port is already allocated` (5433 o 3000) | Otro servicio usa el puerto: cambia `APP_PORT`, o el puerto del host de `db` en `docker-compose.yml`. |
| `extension "btree_gist" is not available` | El proveedor de PostgreSQL no la ofrece. Neon, Supabase, RDS y la imagen oficial sí la incluyen. |
| `Error: P1001 Can't reach database server` | `db` aún no está lista o `DATABASE_URL` apunta mal. En Docker, usa el host `db`; fuera de Docker, `localhost:5433`. |
| La demo quedó en un estado raro | `npm run demo:escenario -- <fase>` siempre parte de cero. |
| Cambié el esquema Prisma | `npm run db:migrate` (local) genera la migración; en servidores, `npm run db:deploy`. |

## Integración continua

`.github/workflows/ci.yml` se ejecuta en cada push y en cada pull request:

1. Instala dependencias, revisa el código (ESLint) y compila (Next.js también verifica tipos).
2. Levanta PostgreSQL 17, aplica las migraciones y ejecuta el escenario completo hasta `rectificacion`.
   Esto recorre demanda, franjas, asignación docente, aulas y 180 matrículas con todas las reglas.
3. Ejecuta la prueba de concurrencia: falla si hay sobrecupo.
4. Construye la imagen Docker de producción.
