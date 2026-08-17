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
RUN pnpm --filter @AutoDM/webhook-worker build

FROM base AS runner
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/webhook-worker/node_modules ./apps/webhook-worker/node_modules
COPY --from=builder /app/apps/webhook-worker/package.json ./apps/webhook-worker/
COPY --from=builder /app/apps/webhook-worker/dist ./apps/webhook-worker/dist
COPY --from=builder /app/packages/ ./packages/

WORKDIR /app/apps/webhook-worker
EXPOSE 3001
CMD ["node", "dist/index.js"]
