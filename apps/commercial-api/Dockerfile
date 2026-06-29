FROM node:22-bookworm-slim AS build
WORKDIR /workspace
ENV NODE_ENV=development
COPY package.json package-lock.json ./
COPY apps/commercial-api/package.json apps/commercial-api/package.json
COPY apps/commercial-web/package.json apps/commercial-web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN npm ci
COPY apps/commercial-api apps/commercial-api
COPY packages/contracts packages/contracts
RUN npm run build --workspace @searchweave/contracts \
 && npm run build --workspace @searchweave/commercial-api

FROM node:22-bookworm-slim AS runtime
WORKDIR /workspace
ENV NODE_ENV=production
RUN groupadd --system --gid 1001 searchweave \
 && useradd --system --uid 1001 --gid searchweave searchweave
COPY --from=build /workspace/package.json /workspace/package-lock.json ./
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/apps/commercial-api/package.json ./apps/commercial-api/package.json
COPY --from=build /workspace/apps/commercial-api/dist ./apps/commercial-api/dist
COPY --from=build /workspace/apps/commercial-api/database ./apps/commercial-api/database
COPY --from=build /workspace/packages/contracts ./packages/contracts
USER searchweave
EXPOSE 4101
CMD ["node", "apps/commercial-api/dist/main.js"]
