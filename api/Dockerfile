# syntax=docker/dockerfile:1.7
FROM node:24-bookworm-slim AS build

RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ \
    NPM_CONFIG_FETCH_RETRIES=3 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=2000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=10000 \
    NPM_CONFIG_FETCH_TIMEOUT=60000
COPY package.json package-lock.json ./

# One dependency installation only. BuildKit caches npm downloads between builds.
RUN --mount=type=cache,target=/root/.npm \
    PRISMA_SKIP_POSTINSTALL_GENERATE=true npm ci --no-audit --no-fund --progress=false

COPY prisma ./prisma
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

# Reuse the same installation for runtime by pruning development packages.
RUN npm prune --omit=dev --no-audit --no-fund \
    && npm cache clean --force

FROM node:24-bookworm-slim AS runtime
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
WORKDIR /app
RUN groupadd -r app \
    && useradd -r -g app app \
    && mkdir -p /app/data /app/templates \
    && chown -R app:app /app

COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma

USER app
EXPOSE 8080
CMD ["sh","-c","npx prisma migrate deploy && node dist/main.js"]
