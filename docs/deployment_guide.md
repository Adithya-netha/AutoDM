# AutoDM — Production Deployment & VM Setup Guide

> **Target Audience:** DevOps, System Administrators, and Developers deploying AutoDM to a Virtual Machine (Linux/Ubuntu VPS, AWS EC2, DigitalOcean Droplet, Hetzner, or Windows VM).  
> **Last Updated:** August 2026

---

## Table of Contents
1. [Production Infrastructure Overview](#1-production-infrastructure-overview)
2. [Server Requirements & Hardware Sizing](#2-server-requirements--hardware-sizing)
3. [Domain, DNS & SSL Reverse Proxy Architecture](#3-domain-dns--ssl-reverse-proxy-architecture)
4. [Step-by-Step VM Provisioning Guide (Ubuntu 22.04 / 24.04 LTS)](#4-step-by-step-vm-provisioning-guide-ubuntu-2204--2404-lts)
5. [Production `.env` Configuration Checklist](#5-production-env-configuration-checklist)
6. [Meta Developer Portal Setup (Production Live Mode)](#6-meta-developer-portal-setup-production-live-mode)
7. [Supabase Production Dashboard Setup](#7-supabase-production-dashboard-setup)
8. [Deploying & Starting the Application Stack](#8-deploying--starting-the-application-stack)
9. [Zero-Downtime Update & Maintenance Procedure](#9-zero-downtime-update--maintenance-procedure)
10. [Troubleshooting, Health Checks & Rollbacks](#10-troubleshooting-health-checks--rollbacks)

---

## 1. Production Infrastructure Overview

The production architecture runs 4 decoupled containers orchestrated by Docker Compose behind a high-performance reverse proxy:

```
                            INTERNET
                                │
                        HTTPS (Port 443)
                                │
                    ┌───────────▼───────────┐
                    │     Reverse Proxy     │
                    │   (Nginx or Caddy)    │
                    │   SSL via Let's Encrypt│
                    └─────┬───────────┬─────┘
                          │           │
     /api/webhooks/meta   │           │   All Other Routes (/*)
     (Port 3001)          │           │   (Port 3000)
                          ▼           ▼
             ┌─────────────────┐ ┌─────────────────┐
             │ webhook-worker  │ │    web (Next)   │
             │ Container       │ │ Container       │
             └────────┬────────┘ └────────┬────────┘
                      │                   │
                      │  Internal Network │
                      ▼                   ▼
             ┌─────────────────────────────────────┐
             │            redis Container          │
             │         (AOF Enabled + LRU)         │
             └──────────────────▲──────────────────┘
                                │
                                │ Jobs Dequeued
                                │
                     ┌──────────┴──────────┐
                     │   queue-consumer    │
                     │   Container (Worker)│
                     └──────────┬──────────┘
                                │
                         Graph API / Supabase
                                │
                                ▼
                         External APIs
```

---

## 2. Server Requirements & Hardware Sizing

### Minimum Recommended VM Specifications:
- **OS:** Ubuntu 22.04 LTS or 24.04 LTS (x86_64 / amd64)
- **CPU:** 2 vCPU cores
- **RAM:** 2 GB to 4 GB RAM (with at least 2 GB swap configured)
- **Disk:** 25 GB+ SSD / NVMe
- **Network:** Static Public IPv4 address

### Memory Allocations (configured in `docker-compose.yml`):
- `redis`: Limit 1600 MB (Maxmemory 1536 MB LRU)
- `web`: Limit 512 MB (Node `--max-old-space-size=384`)
- `webhook-worker`: Limit 400 MB (Node `--max-old-space-size=256`)
- `queue-consumer`: Limit 700 MB (Node `--max-old-space-size=512`)

---

## 3. Domain, DNS & SSL Reverse Proxy Architecture

AutoDM requires two services exposed to the public internet:
1. **Next.js Dashboard (`web`)**: Port `3000`
2. **Webhook Worker (`webhook-worker`)**: Port `3001` (specifically for `/api/webhooks/meta`)

### DNS Setup:
Add an **A Record** pointing your domain (e.g. `dropautopilot.com` or `app.yourdomain.com`) to your VM's public IP address:

| Type | Host / Name | Target / Value | TTL |
|---|---|---|---|
| `A` | `@` (or `app`) | `<YOUR_SERVER_PUBLIC_IP>` | Auto / 300s |
| `A` | `www` | `<YOUR_SERVER_PUBLIC_IP>` | Auto / 300s |

---

### Option A: Using Caddy (Recommended — Zero-Config Automatic SSL)

Install Caddy:
```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

Create `/etc/caddy/Caddyfile`:
```caddy
yourdomain.com, www.yourdomain.com {
    # 1. Route Meta Webhooks to webhook-worker on port 3001
    handle /api/webhooks/meta* {
        reverse_proxy 127.0.0.1:3001 {
            header_up Host {host}
            header_up X-Real-IP {remote_host}
            header_up X-Forwarded-For {remote_host}
            header_up X-Forwarded-Proto {scheme}
        }
    }

    # 2. Route all dashboard & application traffic to Next.js on port 3000
    handle {
        reverse_proxy 127.0.0.1:3000 {
            header_up Host {host}
            header_up X-Real-IP {remote_host}
            header_up X-Forwarded-For {remote_host}
            header_up X-Forwarded-Proto {scheme}
        }
    }
}
```

Reload Caddy:
```bash
sudo systemctl reload caddy
```

---

### Option B: Using Nginx + Certbot

Install Nginx and Certbot:
```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx
```

Create `/etc/nginx/sites-available/autodm`:
```nginx
server {
    server_name yourdomain.com www.yourdomain.com;

    # 1. Webhook Worker Routing
    location /api/webhooks/meta {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 2. Web App Routing
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable site and generate SSL certificate:
```bash
sudo ln -s /etc/nginx/sites-available/autodm /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

---

## 4. Step-by-Step VM Provisioning Guide (Ubuntu 22.04 / 24.04 LTS)

### Step 1: Update Packages & Configure Firewall
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ufw

# Configure Firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

### Step 2: Install Docker & Docker Compose
```bash
# Add Docker's official GPG key:
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

# Add the repository to Apt sources:
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Enable Docker service and add user to docker group:
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```
*(Log out and log back in for docker group permissions to take effect).*

### Step 3: Clone the Repository
```bash
git clone https://github.com/YourOrg/AutoDM.git /home/ubuntu/AutoDM
cd /home/ubuntu/AutoDM
```

---

## 5. Production `.env` Configuration Checklist

Create the production `.env` file in the project root:
```bash
cp .env.example .env
nano .env
```

Populate each variable carefully:

```ini
# ==============================================================================
# AutoDM Production Configuration (.env)
# ==============================================================================

# 1. App Domain (MUST be HTTPS in production for Meta OAuth and secure cookies)
NEXT_PUBLIC_APP_URL=https://yourdomain.com

# 2. Supabase Production Credentials
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_URL=https://your-project.supabase.co

# 3. Meta / Instagram Graph API Credentials
META_APP_ID=1234567890123456
META_APP_SECRET=0123456789abcdef0123456789abcdef
META_WEBHOOK_VERIFY_TOKEN=your_random_custom_verify_token_32_chars
INSTAGRAM_API_VERSION=v26.0

# 4. Redis Container Password & Connection
REDIS_PASSWORD=GenerateAStrongRandomPasswordHere_32Chars!
REDIS_URL=redis://localhost:6379

# 5. BullMQ Worker Concurrency & Safety Rate Limits
QUEUE_CONCURRENCY=50
THROTTLE_ACCOUNT_PER_HOUR=600
THROTTLE_PER_COMMENTER_WINDOW_SECONDS=86400

# 6. Production Logging & Container Optimization
DEBUG_LOGS=false
OUTPUT_STANDALONE=true
```

---

## 6. Meta Developer Portal Setup (Production Live Mode)

In the [Meta for Developers Console](https://developers.facebook.com/apps/):

### 1. Basic Settings:
- **App Domains:** `yourdomain.com`
- **Privacy Policy URL:** `https://yourdomain.com/privacy`
- **Terms of Service URL:** `https://yourdomain.com` (or specific terms URL)
- **User Data Deletion:**
  - **Data Deletion Request Callback URL:** `https://yourdomain.com/api/webhooks/data-deletion`
    (implements Meta's signed_request contract; records requests and returns a
    confirmation code + status link automatically)
  - **Data Deletion Instructions URL:** `https://yourdomain.com/privacy`

### 2. Instagram Basic Display / Instagram API Setup:
- Under **Instagram API with Instagram Login**:
  - **Valid OAuth Redirect URIs:** Add:
    ```
    https://yourdomain.com/api/auth/instagram/callback
    ```
  - Save Changes.

### 3. Webhook Setup:
- Navigate to **Webhooks** -> Select **Instagram** from dropdown:
  - **Callback URL:** `https://yourdomain.com/api/webhooks/meta`
  - **Verify Token:** Must match your `META_WEBHOOK_VERIFY_TOKEN` in `.env`.
  - Click **Verify and Save**.
  - Under **Subscription Fields**, subscribe to **`comments`**.

### 4. Switch App to Live Mode:
- By default, apps are in **Development Mode** (only test users/admins can connect).
- To allow public users to connect their Instagram accounts:
  1. Complete Business Verification in Meta Business Manager.
  2. Request Advanced Access via App Review for permissions:
     - `instagram_business_basic`
     - `instagram_business_manage_messages`
     - `instagram_business_manage_comments`
  3. Toggle the top app switch from **In Development** to **Live**.

---

## 7. Supabase Production Dashboard Setup

In the [Supabase Dashboard](https://supabase.com/dashboard/project/_/auth/url-configuration):

1. **URL Configuration**:
   - **Site URL:** `https://yourdomain.com`
   - **Redirect URLs:** Add:
     ```
     https://yourdomain.com/auth/callback
     ```
2. **Apply Migrations**:
   Ensure all migrations from `supabase/migrations/` have been executed against your production Supabase database:
   - `20260731000000_init.sql`
   - `20260813000000_drop_ig_page_id.sql`
   - `20260816000000_add_stats_counters.sql`
   - `20260818000000_security_and_campaign_caps.sql`

---

## 8. Deploying & Starting the Application Stack

### Start All Services:
```bash
cd /home/ubuntu/AutoDM
docker compose up --build -d
```

### Verify Running Containers:
```bash
docker compose ps
```
You should see 4 healthy containers:
- `autodm-redis-1` (healthy)
- `autodm-web-1` (running on 127.0.0.1:3000)
- `autodm-webhook-worker-1` (running on 127.0.0.1:3001)
- `autodm-queue-consumer-1` (running in background)

### Verify Health Endpoints:
```bash
# Test Webhook Worker Health
curl -i http://127.0.0.1:3001/health
# Expected: HTTP/1.1 200 OK -> "OK"

# Test Next.js App
curl -I http://127.0.0.1:3000/login
# Expected: HTTP/1.1 200 OK
```

---

## 9. Zero-Downtime Update & Maintenance Procedure

When deploying new code or updates from Git:

```bash
cd /home/ubuntu/AutoDM

# 1. Pull latest code
git pull origin main

# 2. Rebuild and restart containers seamlessly
docker compose up --build -d

# 3. Prune old images to save disk space
docker image prune -f
```

### Restarting a Specific Service:
```bash
# Only restart web
docker compose restart web

# Only restart queue consumer
docker compose restart queue-consumer
```

---

## 10. Troubleshooting, Health Checks & Rollbacks

### 1. View Container Logs:
```bash
# Follow all container logs in real time
docker compose logs -f

# Follow specific worker
docker compose logs -f queue-consumer
docker compose logs -f webhook-worker
```

### 2. Checking Redis State:
```bash
docker exec -it autodm-redis-1 redis-cli -a "$REDIS_PASSWORD" ping
# Expected: PONG
```

### 3. Emergency Rollback:
If a deployment fails:
```bash
# Check previous git commits
git log -n 5 --oneline

# Checkout previous stable commit
git checkout <PREVIOUS_STABLE_COMMIT_HASH>

# Rebuild containers
docker compose up --build -d
```

### 4. Restarting the Entire Stack:
```bash
docker compose down
docker compose up -d
```

---

## Appendix: GHCR Pull Credentials on the VPS (GHCR_PAT)

The deploy workflow logs the VPS into GHCR using `secrets.GHCR_PAT || secrets.GITHUB_TOKEN`.
`GITHUB_TOKEN` is ephemeral (expires when the workflow run ends), so without a PAT any
**manual** `docker compose pull` on the VPS fails authentication after the job finishes.

### One-time setup:
1. GitHub → Settings → Developer settings → **Personal access tokens (classic)** → Generate new token.
2. Scope: **`read:packages`** only. Long expiry (or no expiry) recommended.
3. Repo → Settings → Secrets and variables → Actions → New repository secret:
   - Name: `GHCR_PAT`
   - Value: the token.

Until `GHCR_PAT` is set, deploys keep working via the `GITHUB_TOKEN` fallback.
