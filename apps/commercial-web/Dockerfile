FROM node:22-bookworm-slim AS build
WORKDIR /workspace
ENV NODE_ENV=development
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_COMMERCIAL_API_URL=/api/v1
ARG NEXT_PUBLIC_SEARCHWEAVE_APP_URL=http://localhost:3000
ARG COMMERCIAL_WEB_URL=http://localhost:4100
ENV NEXT_PUBLIC_COMMERCIAL_API_URL=$NEXT_PUBLIC_COMMERCIAL_API_URL
ENV NEXT_PUBLIC_SEARCHWEAVE_APP_URL=$NEXT_PUBLIC_SEARCHWEAVE_APP_URL
ENV COMMERCIAL_WEB_URL=$COMMERCIAL_WEB_URL
COPY package.json package-lock.json ./
COPY apps/commercial-api/package.json apps/commercial-api/package.json
COPY apps/commercial-web/package.json apps/commercial-web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN npm ci
COPY apps/commercial-web apps/commercial-web
RUN npm run build --workspace @searchweave/commercial-web \
 && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime
WORKDIR /workspace
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=4100
ENV HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nextjs \
 && useradd --system --uid 1001 --gid nextjs nextjs
COPY --from=build --chown=nextjs:nextjs /workspace/package.json /workspace/package-lock.json ./
COPY --from=build --chown=nextjs:nextjs /workspace/node_modules ./node_modules
COPY --from=build --chown=nextjs:nextjs /workspace/apps/commercial-web/package.json ./apps/commercial-web/package.json
COPY --from=build --chown=nextjs:nextjs /workspace/apps/commercial-web/.next ./apps/commercial-web/.next
COPY --from=build --chown=nextjs:nextjs /workspace/apps/commercial-web/public ./apps/commercial-web/public
USER nextjs
EXPOSE 4100
CMD ["npm", "run", "start", "--workspace", "@searchweave/commercial-web"]
