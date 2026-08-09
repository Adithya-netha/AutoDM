# AutoDM

Instagram Comment-to-DM Automation SaaS.

## Prerequisites
- Node.js 24 LTS
- pnpm
- Wrangler CLI
- Supabase CLI

## Local Development
1. `pnpm install`
2. `cp .env.example .env.local` and fill in values.
3. Start the Next.js app: `pnpm --filter @AutoDM/web dev`
4. Start webhook worker: `pnpm --filter @AutoDM/webhook-worker dev`
5. Start queue consumer: `pnpm --filter @AutoDM/queue-consumer dev`

See `AUTODM_COMPLETE_BUILD_SPECIFICATION.md` for full context.
