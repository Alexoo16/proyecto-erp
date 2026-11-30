# syntax=docker/dockerfile:1
#
# ERP Académico FISI — imagen multietapa
#
#   produccion    servidor Next.js mínimo (salida standalone). Es la imagen que se despliega.
#   herramientas  dependencias completas + Prisma CLI + tsx: migraciones, seed, escenarios de demo
#                 y prueba de concurrencia. No se expone a internet.
#
# Uso habitual: docker compose --profile app up -d --build   (ver docs/despliegue.md)

ARG NODE_VERSION=22

# ─────────────────────────── Base ───────────────────────────
FROM node:${NODE_VERSION}-bookworm-slim AS base
# OpenSSL lo necesita el motor de migraciones de Prisma.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ─────────────────────── Dependencias ───────────────────────
FROM base AS deps
# El postinstall ejecuta «prisma generate», que necesita el esquema y su configuración.
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# Solo para que prisma.config.ts tenga una URL válida al generar; no se conecta a nada.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN npm ci

# ─────────────────────── Compilación ────────────────────────
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    NEXT_OUTPUT=standalone
RUN npx prisma generate && npm run build

# ───────────────────── Herramientas (CLI) ───────────────────
FROM builder AS herramientas
ENV NODE_ENV=development
# DATABASE_URL real se inyecta al ejecutar (docker compose).
CMD ["npm", "run", "db:deploy"]

# ─────────────────────── Producción ─────────────────────────
FROM base AS produccion
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
