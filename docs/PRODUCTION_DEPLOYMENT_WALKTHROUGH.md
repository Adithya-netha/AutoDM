# AutoDM — Production Cloud VPS Deployment Guide

> **Scope:** Comprehensive, step-by-step production deployment manual for hosting **AutoDM** on a Cloud VPS (Hostinger, Hetzner, AWS, DigitalOcean, Linode) with a custom domain, automated Let's Encrypt SSL/TLS certificates, reverse proxy routing, and live Meta/Instagram API integration.

---

## Table of Contents
1. [Architecture Overview](#1-architecture-overview)
2. [Prerequisites Checklist](#2-prerequisites-checklist)
3. [Phase 1: Domain & DNS Configuration](#phase-1-domain--dns-configuration)
4. [Phase 2: VPS Provisioning & Firewall Hardening](#phase-2-vps-provisioning--firewall-hardening)
5. [Phase 3: Caddy Reverse Proxy & Automatic SSL](#phase-3-caddy-reverse-proxy--automatic-ssl)
6. [Phase 4: Application Deployment & Docker Stack](#phase-4-application-deployment--docker-stack)
7. [Phase 5: Supabase Production Configuration](#phase-5-supabase-production-configuration)
8. [Phase 6: Meta for Developers Console Setup (Live Mode)](#phase-6-meta-for-developers-console-setup-live-mode)
9. [Phase 7: Live Verification & Testing](#phase-7-live-verification--testing)
10. [Phase 8: Zero-Downtime Updates & Maintenance](#phase-8-zero-downtime-updates--maintenance)
11. [Troubleshooting & Gotchas](#troubleshooting--gotchas)

---

## 1. Architecture Overview

In production, user traffic and Meta webhooks enter via encrypted **HTTPS (Port 443)**. The **Caddy Reverse Proxy** on the host OS handles SSL certificates and forwards traffic through internal loopback (`127.0.0.1`) to the Docker containers.

```
                              PUBLIC INTERNET
                                     │
                   HTTPS (Port 443) / HTTP (Port 80)
                                     │
                                     ▼
             ┌───────────────────────────────────────────────┐
             │       Caddy (Automatic SSL Reverse Proxy)     │
             │          Running on Host VPS Ports 80/443     │
             └───────────────┬───────────────┬───────────────┘
                             │               │
  https://yourdomain.com/api/webhooks/meta   │   https://yourdomain.com/*
  (Forwarded to Port 3001)                   │   (Forwarded to Port 3000)
                             ▼               ▼
                   ┌──────────────────┐ ┌──────────────────┐
                   │  webhook-worker  │ │    web (Next)    │
                   │    Container     │ │    Container     │
                   └────────┬─────────┘ └────────┬─────────┘
                            │                    │
                            └─────────┬──────────┘
                                      ▼
                            ┌───────────────────┐
                            │   redis:7-alpine  │ (BullMQ: SEND_QUEUE)
                            └─────────┬─────────┘
                                      │
                                      ▼
                            ┌───────────────────┐
                            │  queue-consumer   │ (Concurrency: 50)
                            └─────────┬─────────┘
                                      │
                        ┌─────────────┴─────────────┐
                        ▼                           ▼
              ┌───────────────────┐       ┌───────────────────┐
              │  Meta Graph API   │       │   Supabase DB     │
              │  (Private DM)     │       │   (PostgreSQL)    │
              └───────────────────┘       └───────────────────┘
```

---

## 2. Prerequisites Checklist

Before beginning, ensure you have:
1. **A Cloud VPS:** Ubuntu 22.04 LTS or 24.04 LTS (Minimum: 2 vCPUs, 2 GB–4 GB RAM, 25 GB+ SSD).
2. **A Public IPv4 Address:** Provided by your VPS host (e.g. `142.250.190.46`).
3. **A Custom Domain:** (e.g. `dropautopilot.com` from Namecheap, Cloudflare, GoDaddy, Hostinger).
4. **A Supabase Project:** PostgreSQL database with migrations applied.
5. **A Meta Developer Account:** An Instagram App in Meta Developer Console.

---

## Phase 1: Domain & DNS Configuration

Point your domain name to your VPS IP address at your DNS provider:

1. Open the **DNS Management** panel for your domain.
2. Add the following **A Records**:

| Type | Name / Host | Target / Value | TTL |
| :--- | :--- | :--- | :--- |
| **`A`** | **`@`** (root domain) | `<YOUR_VPS_PUBLIC_IP>` | Auto / 300s |
| **`A`** | **`www`** | `<YOUR_VPS_PUBLIC_IP>` | Auto / 300s |

*(DNS propagation typically takes 2–15 minutes. Verify using `nslookup yourdomain.com` or `dig yourdomain.com`).*

---

## Phase 2: VPS Provisioning & Firewall Hardening

Connect to your VPS via SSH from your laptop:
```powershell
ssh root@<YOUR_VPS_PUBLIC_IP>
```

### 1. Update System Packages
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ufw
```

### 2. Configure Uncomplicated Firewall (UFW)
Only expose ports required for SSH and Web traffic:
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP (SSL challenges)
sudo ufw allow 443/tcp   # HTTPS (Encrypted Web Traffic)
sudo ufw enable
```

### 3. Install Docker and Docker Compose
```bash
# Install Docker and Docker Compose Plugin
sudo apt install -y docker.io docker-compose-v2
sudo systemctl enable --now docker

# (Optional) If using a non-root user:
sudo usermod -aG docker $USER
```

---

## Phase 3: Caddy Reverse Proxy & Automatic SSL

We use **Caddy** because it provisions and auto-renews free Let's Encrypt SSL/TLS certificates with zero configuration.

### 1. Install Caddy
```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLF 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLF 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
```

### 2. Configure the Caddyfile
Open `/etc/caddy/Caddyfile`:
```bash
sudo nano /etc/caddy/Caddyfile
```

Replace its contents with the following (replace `dropautopilot.com` with your actual domain):

```caddy
dropautopilot.com, www.dropautopilot.com {
    # 1. Route Instagram Webhooks directly to the Webhook Worker
    handle /api/webhooks/meta* {
        reverse_proxy 127.0.0.1:3001
    }

    # 2. Route all Dashboard, Auth, and Page traffic to Next.js
    handle {
        reverse_proxy 127.0.0.1:3000
    }
}
```

> **Save & Exit:** Press **`CTRL + O`**, then **`Enter`**, then **`CTRL + X`**.

### 3. Start Caddy
```bash
sudo systemctl reload caddy
```

---

## Phase 4: Application Deployment & Docker Stack

### 1. Clone the AutoDM Repository
```bash
git clone https://github.com/Adithya-netha/AutoDM.git /root/AutoDM
cd /root/AutoDM
```

### 2. Create the Production `.env` File
```bash
nano .env
```

Paste your production credentials:

```ini
# ==============================================================================
# AutoDM Production Configuration (.env)
# ==============================================================================

# 1. App Domain & Public URL (Must be HTTPS)
NEXT_PUBLIC_APP_URL=https://dropautopilot.com

# 2. Supabase Database & Auth Credentials
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
SUPABASE_URL=https://your-project.supabase.co

# 3. Meta / Instagram Graph API Credentials
META_APP_ID=your_meta_app_id
META_APP_SECRET=your_meta_app_secret
META_WEBHOOK_VERIFY_TOKEN=your_random_secure_verify_token
INSTAGRAM_API_VERSION=v26.0

# 4. Redis Container Password
REDIS_PASSWORD=YourStrongRedisPasswordHere!

# 5. Background Queue & Rate Limit Throttles
QUEUE_CONCURRENCY=50
THROTTLE_ACCOUNT_PER_HOUR=600
THROTTLE_PER_COMMENTER_WINDOW_SECONDS=86400

# 6. Logging & Optimization
DEBUG_LOGS=false
OUTPUT_STANDALONE=true
```

> **Save & Exit:** Press **`CTRL + O`**, then **`Enter`**, then **`CTRL + X`**.

### 3. Launch the Application Stack
```bash
docker compose up --build -d
```

### 4. Verify Running Containers
```bash
docker compose ps
```
All 4 services should show **`Up`** / **`healthy`**:
* `autodm-redis-1`
* `autodm-web-1` (Port 3000)
* `autodm-webhook-worker-1` (Port 3001)
* `autodm-queue-consumer-1`

---

## Phase 5: Supabase Production Configuration

1. Log in to your **[Supabase Dashboard](https://supabase.com/dashboard)**.
2. Select your project $\to$ **Authentication $\to$ URL Configuration**:
   * **Site URL:** `https://dropautopilot.com`
   * **Redirect URLs (Allowed Callbacks):**
     * `https://dropautopilot.com/auth/callback`
     * `https://dropautopilot.com/**`
3. Click **Save**.

---

## Phase 6: Meta for Developers Console Setup (Live Mode)

In the **[Meta for Developers Console](https://developers.facebook.com/apps/)**:

### 1. App Basic Settings:
* **App Domains:** `dropautopilot.com`
* **Privacy Policy URL:** `https://dropautopilot.com/privacy`
* **User Data Deletion:** `https://dropautopilot.com/privacy`

### 2. Instagram Login (OAuth Callback):
* Navigate to **Instagram API (or Instagram Login) $\to$ Settings**:
* Under **Valid OAuth Redirect URIs**, add:
  ```
  https://dropautopilot.com/api/auth/instagram/callback
  ```
* Click **Save Changes**.

### 3. Webhooks (Meta Ingestion):
* Navigate to **Webhooks $\to$ Instagram**:
  * **Callback URL:** `https://dropautopilot.com/api/webhooks/meta`
  * **Verify Token:** The exact value of `META_WEBHOOK_VERIFY_TOKEN` from your `.env`.
  * Click **Verify and Save**.
  * Under **Subscription Fields**, subscribe to **`comments`**.

### 4. Switch App to Live:
* Toggle the switch at the top of the Meta console from **In Development** to **Live**.

---

## Phase 7: Live Verification & Testing

### 1. Test the Web Dashboard
Open Chrome/Safari and visit:
👉 **`https://dropautopilot.com`**
* Verify the SSL padlock appears (HTTPS).
* Log in via Email and Password.
* Click **"Connect Instagram Account"** and verify that Meta OAuth completes and links your profile.

### 2. Test the Live Comment Automation
1. Create a campaign on your dashboard:
   * Select a Post / Reel.
   * Set Trigger Keyword: `LINK`
   * Set Reply Message: `Here is your requested link: https://dropautopilot.com`
2. Using a different Instagram account, comment `"LINK"` on that Reel.
3. Stream the server logs:
   ```bash
   docker compose logs -f webhook-worker queue-consumer
   ```
4. You will see:
   * `[Webhook Worker] Extracted 1 comment(s) from payload`
   * `[Queue] DM sent for comment <id>`
5. Check Instagram Direct Messages — the private reply will be delivered in < 2 seconds!

---

## Phase 8: Zero-Downtime Updates & Maintenance

Whenever you push new code or features to GitHub:

```bash
# 1. Connect to VPS
ssh root@<YOUR_VPS_PUBLIC_IP>
cd /root/AutoDM

# 2. Pull latest code
git pull origin main

# 3. Rebuild and restart changed containers seamlessly
docker compose up --build -d
```
*(Docker will recompile only the modified services and swap the containers with zero downtime).*

---

## Troubleshooting & Gotchas

### 1. `Invalid redirect_uri` on Meta Login
* **Cause:** The URL in `.env` (`NEXT_PUBLIC_APP_URL`) does not match the URL entered in Meta Console under *Valid OAuth Redirect URIs*.
* **Fix:** Ensure both use `https://yourdomain.com/api/auth/instagram/callback` with `https://` (no trailing slash).

### 2. Webhook verification fails in Meta Console
* **Cause:** `META_WEBHOOK_VERIFY_TOKEN` mismatch or Caddy not forwarding `/api/webhooks/meta` to port 3001.
* **Fix:** Check Caddy routing (`systemctl status caddy`) and verify token string in `.env`.

### 3. Redis Eviction Warning
* **Fix:** Ensure `docker-compose.yml` uses `--maxmemory-policy noeviction` to protect BullMQ queue locks.
