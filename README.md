# AutoDM — Instagram Automation & Engagement Engine

[![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?logo=nodedotjs)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-9.5-F69220?logo=pnpm)](https://pnpm.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker)](https://www.docker.com/)

AutoDM is an enterprise-grade Instagram automation platform engineered for creators, brands, and agencies. It turns comments, mentions, and story interactions into automated private direct messages (DMs) with zero latency, robust rate-limiting, and 100% Meta Graph API compliance.

---

## 1. System Architecture

```mermaid
flowchart TD
    subgraph Clients["Client Layer"]
        U["End Users / Mobile Web / Desktop"]
        IG["Instagram Users (Comments / Story / DMs)"]
    end

    subgraph ReverseProxy["Edge / Reverse Proxy (VPS)"]
        Caddy["Caddy / Nginx (HTTPS + TLS Auto)"]
    end

    subgraph AppCluster["AutoDM Application Services (Docker)"]
        Web["apps/web\nNext.js 15 App Router\n(Port 3000)"]
        Worker["apps/webhook-worker\nExpress Webhook Ingest\n(Port 3001)"]
        Consumer["apps/queue-consumer\nBullMQ Dispatch Worker\n(Port 3002)"]
    end

    subgraph DataPlane["Data & Message Bus"]
        Redis[("Redis 7 Alpine\nBullMQ Queues & Sliding Limiter\n(Maxmemory 256MB)")]
        Supabase[("Supabase PostgreSQL\nAuth, RLS, Campaigns, Logs")]
    end

    subgraph External["External Integrations"]
        Meta["Meta Graph API\n(v26.0 Webhooks & Send DM)"]
        Cashfree["Cashfree Payment Gateway\n(India - UPI / Cards / Netbanking)"]
        Dodo["Dodo Payments\n(International - USD / Cards)"]
        Resend["Resend Transactional Email"]
    end

    U -->|HTTPS| Caddy
    Caddy -->|Proxy 3000| Web
    Caddy -->|Proxy 3001| Worker

    IG -->|Trigger Event| Meta
    Meta -->|POST /api/webhooks/meta| Worker
    Cashfree -->|POST /api/webhooks/cashfree| Worker
    Dodo -->|POST /api/webhooks/dodo| Worker

    Worker -->|Enqueues Send & Payment Jobs| Redis
    Consumer -->|Consumes Jobs| Redis
    Consumer -->|Fetch Token & Campaign Info| Supabase
    Consumer -->|Dispatch Private DM| Meta

    Web -->|User Auth & Manage Campaigns| Supabase
    Web -->|Create Payment Order| Cashfree
    Web -->|Transactional Email| Resend
```

### Monorepo Structure

```
AutoDM/
├── apps/
│   ├── web/               # Next.js 15 App Router, React 19, Server Actions, Dynamic Pricing
│   ├── webhook-worker/    # Express webhook ingestion (Meta, Cashfree, Dodo) + DoS protection
│   └── queue-consumer/    # BullMQ worker: message dispatch, token refresh cron, rate limiters
├── packages/
│   ├── db/                # Supabase SSR clients, schema definitions, RLS helpers
│   └── shared/            # Types, logger, crypto verification, plans, Instagram API client
├── supabase/
│   └── migrations/        # PostgreSQL migrations with RLS policies & constraints
├── docker-compose.prod.yml# Production container orchestration with VPS resource constraints
└── .env.example           # Fully annotated environment configuration template
```

---

## 2. VPS Deployment (1 vCPU / 2 GB RAM)

AutoDM is strictly tuned to operate reliably on budget cloud virtual servers (e.g., Hetzner, DigitalOcean, Linode) with **1 vCPU / 2 GB RAM / 2 TB Bandwidth**.

### Memory Allocation Plan

| Container | Image | Memory Limit | Heap / Sizing Setting | Role |
| :--- | :--- | :--- | :--- | :--- |
| `redis` | `redis:7-alpine` | **350 MB** | `maxmemory 256mb`, `noeviction` | BullMQ queue state & sliding rate limits |
| `web` | `autodm-web` | **380 MB** | `--max-old-space-size=300` | Next.js 15 standalone application |
| `webhook-worker` | `autodm-webhook-worker` | **240 MB** | `--max-old-space-size=180` | High-concurrency webhook ingestion |
| `queue-consumer` | `autodm-queue-consumer` | **400 MB** | `--max-old-space-size=300` | Graph API dispatching (`concurrency: 15`) |
| **System Reserve** | Host OS / Caddy | **~650 MB** | Kernel, systemd, TLS termination | Buffer preventing Linux OOM kills |
| **Total** | | **2,000 MB** | | |

---

## 3. Quickstart & Deployment

### Step 1: Clone and Configure Environment

```bash
git clone https://github.com/Adithya-netha/AutoDM.git
cd AutoDM

# Create production environment file from specification
cp .env.example .env
```

Edit `.env` and configure your credentials:
- **Supabase**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Meta / Instagram**: `META_APP_ID`, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`
- **Redis Password**: `REDIS_PASSWORD=YourStrongRandomPasswordHere`
- **Pricing**: `PRO_PRICE_INR=799`, `PRO_PRICE_USD=9`, `PRO_YEARLY_DISCOUNT_PERCENT=20`
- **Cashfree**: `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV=PRODUCTION`

### Step 2: Push Database Migrations

```bash
npx supabase link --project-ref your-supabase-ref
npx supabase db push
```

### Step 3: Launch with Docker Compose

```bash
docker compose -f docker-compose.prod.yml up -d
```

Check status and service logs:
```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f
```

### Step 4: Configure Reverse Proxy (Caddyfile Example)

Install Caddy for automatic Let's Encrypt SSL certificates:

```caddy
yourdomain.com {
    # Next.js Web App
    reverse_proxy 127.0.0.1:3000

    # Webhook Worker (Meta & Payments Webhooks)
    handle /api/webhooks/* {
        reverse_proxy 127.0.0.1:3001
    }
}
```

---

## 4. Local Development

### Prerequisites
- Node.js 20.x or higher
- pnpm 9.5+ (`npm install -g pnpm`)
- Docker Desktop (for local Redis)

### Setup & Run

```bash
# 1. Install dependencies across monorepo
pnpm install

# 2. Start local Redis container
docker run -d --name autodm-redis -p 6379:6379 redis:7-alpine

# 3. Run development servers
pnpm dev
```

### Verification & Quality Checks

Run the complete test and quality pipeline across all packages:

```bash
# Type check all 5 workspace projects
pnpm typecheck

# Run unit and integration tests (Vitest)
pnpm test

# Run ESLint across monorepo
pnpm lint

# Production Next.js build test
pnpm --filter @AutoDM/web build
```

---

## 5. Security & Reliability Features

1. **Zero Hardcoded Prices**: All pricing and discounts are dynamically driven by server environment variables (`PRO_PRICE_INR`, `PRO_PRICE_USD`, `PRO_YEARLY_DISCOUNT_PERCENT`) and passed via SSR props—never exposed through client bundles or hardcoded constants.
2. **Lossless Analytics**: Redis metric counters (`dm_sent_count`, `active_campaigns`) use safe multi-stage synchronization (`SRANDMEMBER` -> Supabase RPC -> `SREM`) preventing metric loss if the database disconnects.
3. **Sliding-Window Rate Limiting**: Dual-level throttling:
   - Account-level: Caps sends at 600 DMs/hr per Instagram account (safely under Meta's 750 limit).
   - User-level: 24-hour cooldown prevents spamming individual commenters.
4. **Anti-DoS Webhook Ingestion**: Webhook worker uses `express-rate-limit`, `helmet()`, and immediate `503 Service Unavailable` backpressure when in-flight matching queues reach capacity.
5. **Atomic Operations**: Database campaigns use PostgreSQL transactional functions (`create_campaign_atomic`) preventing partial updates and state corruption.

---

## 6. License

Proprietary © AutoDM. All rights reserved.
