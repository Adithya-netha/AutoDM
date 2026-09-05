FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS builder
WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc* ./
COPY packages/db/package.json ./packages/db/
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/
COPY apps/webhook-worker/package.json ./apps/webhook-worker/
COPY apps/queue-consumer/package.json ./apps/queue-consumer/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @AutoDM/shared build
RUN pnpm --filter @AutoDM/db build
RUN pnpm --filter @AutoDM/queue-consumer build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/apps/queue-consumer/node_modules ./apps/queue-consumer/node_modules
COPY --from=builder --chown=node:node /app/apps/queue-consumer/package.json ./apps/queue-consumer/
COPY --from=builder --chown=node:node /app/apps/queue-consumer/dist ./apps/queue-consumer/dist
COPY --from=builder --chown=node:node /app/packages/ ./packages/

USER node
WORKDIR /app/apps/queue-consumer
EXPOSE 3002
CMD ["node", "dist/index.js"]

