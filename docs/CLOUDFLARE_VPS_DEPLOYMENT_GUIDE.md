# Cloudflare + VPS Production Deployment & Performance Guide

This guide details how to deploy **AutoDM** on a VPS behind **Cloudflare's Free Edge Network** using **Caddy** as a reverse proxy to your Docker containers.

---

## 1. System Architecture

```mermaid
flowchart LR
    A[Followers & Meta Webhooks] --> B[Cloudflare Edge DNS & WAF]
    B -->|cf-ipcountry: IN / cf-connecting-ip| C[Caddy on VPS :443]
    C -->|Reverse Proxy| D[Docker: AutoDM Web :3000]
    C -->|Reverse Proxy| E[Docker: Webhook Worker :3001]
    D & E --> F[(Redis :6379)]
    F --> G[Docker: Queue Consumer :3002]
    G -->|Meta Graph API| H[Instagram Private Replies]
```

---

## 2. Performance Impact & Benefits

| Feature | Impact on AutoDM |
| :--- | :--- |
| **Edge Asset Caching** | Next.js static JS/CSS/Fonts are served from 300+ edge data centers in **< 15ms** without touching your VPS. |
| **VPS Resource Savings** | Up to **70% of web traffic** is absorbed at Cloudflare's edge, leaving 100% of VPS CPU/RAM for background DM sending and BullMQ workers. |
| **Brotli Compression** | Compresses payload size by an additional **20–30%** over standard Gzip. |
| **GeoIP Country Routing** | Cloudflare automatically attaches `cf-ipcountry: IN` for Indian users, activating localized INR pricing (`₹799 / ₹7,670`) and Cashfree checkout automatically. |
| **Unmetered DDoS Mitigation** | Completely hides your VPS origin IP address from public scanners and protects against Layer 7 attacks for free. |

---

## 3. Step-by-Step Cloudflare Configuration

### Step 1: Add Domain & Point Nameservers
1. Create a free account on [Cloudflare](https://dash.cloudflare.com/).
2. Click **Add a Domain** $\rightarrow$ Enter your domain (e.g., `yourdomain.com`) $\rightarrow$ Select the **Free ($0)** plan.
3. Replace the existing nameservers at your domain registrar (GoDaddy, Namecheap, Hostinger, etc.) with the two assigned by Cloudflare (e.g. `eva.ns.cloudflare.com`, `tom.ns.cloudflare.com`).

---

### Step 2: Configure DNS A Records
In Cloudflare Dashboard $\rightarrow$ **DNS** $\rightarrow$ **Records**, create the following records pointing to your VPS public IPv4 address:

| Type | Name | Content (IPv4) | Proxy Status | TTL |
| :--- | :--- | :--- | :--- | :--- |
| **A** | `@` *(root)* | `YOUR_VPS_IP` | 🟠 **Proxied** | Auto |
| **A** | `www` | `YOUR_VPS_IP` | 🟠 **Proxied** | Auto |
| **A** | `webhooks` | `YOUR_VPS_IP` | 🟠 **Proxied** | Auto |

> [!IMPORTANT]
> Keep the orange cloud icon 🟠 (**Proxied**) enabled. This enables SSL, DDoS shielding, and GeoIP country headers.

---

### Step 3: Configure SSL/TLS Encryption Mode
1. In Cloudflare, go to **SSL/TLS** $\rightarrow$ **Overview**.
2. Set the encryption mode to **Full (Strict)**.

```
Browser --[HTTPS]--> Cloudflare --[HTTPS]--> Caddy on VPS (Zero Redirect Loops)
```

---

### Step 4: Create WAF Bypass Rule for Webhooks (CRITICAL)
Cloudflare's bot mitigation can accidentally challenge automated webhooks from Meta and Cashfree with a CAPTCHA.

1. In Cloudflare, navigate to **Security** $\rightarrow$ **WAF** $\rightarrow$ **Custom Rules**.
2. Click **Create Rule**:
   - **Rule Name**: `Bypass Webhook Verification`
   - **Field**: `URI Path`
   - **Operator**: `starts with`
   - **Value**: `/api/webhooks/`
   - **Action**: `Skip` $\rightarrow$ Check all components:
     - [x] *WAF components*
     - [x] *All Rate Limiting Rules*
     - [x] *All Super Bot Fight Mode Rules*
3. Click **Deploy**.

---

## 4. VPS Reverse Proxy Setup (Caddy)

Caddy is the recommended reverse proxy for AutoDM because it passes `CF-Connecting-IP` and `CF-IPCountry` automatically, provisions HTTPS certificates automatically, and requires only 3 lines of configuration.

### Install Caddy on Ubuntu/Debian:
```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install caddy -y
```

### Configure `/etc/caddy/Caddyfile`:
```caddy
# Main Web App & Dashboard
yourdomain.com, www.yourdomain.com {
    reverse_proxy 127.0.0.1:3000
}

# Webhook Ingestion Worker (Meta & Cashfree)
webhooks.yourdomain.com {
    reverse_proxy 127.0.0.1:3001
}
```

### Reload Caddy:
```bash
sudo systemctl reload caddy
```

---

## 5. Production Environment Variables (`.env`)

On your production VPS, ensure your `.env` contains:

```env
# Application Domain
NEXT_PUBLIC_APP_URL=https://yourdomain.com

# Supabase Production Credentials
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
SUPABASE_URL=https://your-project.supabase.co

# Meta Graph API
META_APP_ID=your_meta_app_id
META_APP_SECRET=your_meta_app_secret
META_WEBHOOK_VERIFY_TOKEN=your_custom_secure_verify_token_32_chars
INSTAGRAM_API_VERSION=v26.0
GRAPH_API_TIMEOUT_MS=25000

# Redis & Queues
REDIS_URL=redis://:AutoDMSecurePass@redis:6379
REDIS_PASSWORD=AutoDMSecurePass
QUEUE_CONCURRENCY=50
QUEUE_MAX_ATTEMPTS=6

# Cashfree Production Credentials
CASHFREE_APP_ID=your_production_app_id
CASHFREE_SECRET_KEY=your_production_secret_key
CASHFREE_ENV=PRODUCTION
CASHFREE_API_VERSION=2023-08-01
NEXT_PUBLIC_CASHFREE_MODE=production

# Server-Authoritative Pricing & Annual Discount
PRO_PRICE_INR=799
PRO_PRICE_USD=9
PRO_YEARLY_DISCOUNT_PERCENT=20
PRO_YEARLY_PRICE_INR=7670
PRO_YEARLY_PRICE_USD=86
DEFAULT_GEO_COUNTRY=GLOBAL

# Plan Quotas
FREE_PLAN_MAX_SENDS=1000
FREE_PLAN_MAX_CAMPAIGNS=1
PRO_PLAN_MAX_SENDS=100000
PRO_PLAN_MAX_CAMPAIGNS=1000
```

---

## 6. Launching AutoDM on Your VPS

From your project root on the VPS:

```bash
# 1. Build and start all 4 production containers in background
docker compose up --build -d

# 2. Check container status
docker compose ps

# 3. View live logs across microservices
docker compose logs -f
```

---

## 7. Production Verification Commands

Test your live domain endpoints after deployment:

```bash
# 1. Check web application response & SSL
curl -I https://yourdomain.com

# 2. Verify webhook worker endpoint
curl -I https://webhooks.yourdomain.com/health

# 3. Verify queue consumer health
curl http://localhost:3002/health
```
