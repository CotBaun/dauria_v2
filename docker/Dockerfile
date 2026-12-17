# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim AS backend-builder
WORKDIR /build/backend
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY backend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY backend/ ./
RUN npm run build

FROM node:22-bookworm-slim AS backend-prod-deps
WORKDIR /build/backend
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY backend/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8095
ENV DB_PATH=/app/data/db/portal.sqlite
ENV MEDIA_DIR=/app/data/media
ENV FRONTEND_DIST_DIR=/app/public

COPY --from=backend-prod-deps /build/backend/node_modules ./node_modules
COPY backend/package.json ./package.json
COPY --from=backend-builder /build/backend/dist ./dist
COPY --from=frontend-builder /build/frontend/dist ./public

RUN mkdir -p /app/data/db /app/data/media/paintings /app/data/media/covers /app/data/media/audio /app/data/media/.tmp-uploads \
  && chown -R node:node /app

USER node

EXPOSE 8095

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8095/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]
