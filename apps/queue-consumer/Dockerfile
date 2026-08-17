FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS builder
WORKDIR /app
COPY . .
RUN pnpm install
RUN pnpm --filter @AutoDM/shared build
RUN pnpm --filter @AutoDM/db build
RUN pnpm --filter @AutoDM/queue-consumer build

FROM base AS runner
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/queue-consumer/node_modules ./apps/queue-consumer/node_modules
COPY --from=builder /app/apps/queue-consumer/package.json ./apps/queue-consumer/
COPY --from=builder /app/apps/queue-consumer/dist ./apps/queue-consumer/dist
COPY --from=builder /app/packages/ ./packages/

WORKDIR /app/apps/queue-consumer
CMD ["node", "dist/index.js"]
