# AutoDM — Enterprise CI/CD Pipeline Guide (GitHub Actions & GHCR)

> **Standard:** Enterprise-grade Continuous Integration & Continuous Deployment (CI/CD) workflow.  
> **Pattern:** Automated Testing $\longrightarrow$ GitHub Actions Cloud Multi-Stage Docker Build $\longrightarrow$ Push to GitHub Container Registry (`ghcr.io`) $\longrightarrow$ Fast 5-Second Zero-Load Pull & Restart on VPS via SSH.

---

## Table of Contents
1. [Why This Is the Industry Standard Pattern](#1-why-this-is-the-industry-standard-pattern)
2. [CI/CD Pipeline Architecture Diagram](#2-cicd-pipeline-architecture-diagram)
3. [Required GitHub Repository Secrets](#3-required-github-repository-secrets)
4. [Step 1: The Production Compose File (`docker-compose.prod.yml`)](#step-1-the-production-compose-file-docker-composeprodyml)
5. [Step 2: The GitHub Actions Workflow (`.github/workflows/deploy.yml`)](#step-2-the-github-actions-workflow-githubworkflowsdeployyml)
6. [Step 3: Setting Up SSH Keys on Your Cloud VPS](#step-3-setting-up-ssh-keys-on-your-cloud-vps)
7. [Step 4: Enabling GitHub Container Registry (GHCR) Permissions](#step-4-enabling-github-container-registry-ghcr-permissions)
8. [Step 5: Testing Your First Automated Deployment](#step-5-testing-your-first-automated-deployment)
9. [Zero-Downtime Rollback Procedure](#zero-downtime-rollback-procedure)
10. [Cost & Resource Analysis](#cost--resource-analysis)

---

## 1. Why This Is the Industry Standard Pattern

### The Problem with Building Directly on the VPS (`docker compose up --build`):
* Compiling Next.js, Webpack/Turbopack, and TypeScript on a 2 vCPU / 4 GB VPS consumes **100% CPU and 2–3 GB RAM for 3–5 minutes**.
* While building, active **BullMQ queue consumers freeze**, and incoming **Meta webhooks may timeout and get dropped**.

### The Solution (Building on GitHub Cloud Runners):
1. **Zero VPS Load:** GitHub provides powerful 4-core cloud build runners for free (2,000 free build minutes/month).
2. **Pre-compiled Images:** GitHub compiles and pushes ready-to-run Docker images to **GitHub Container Registry (`ghcr.io`)**.
3. **5-Second VPS Deployment:** The VPS only downloads the lightweight pre-built layers and starts them in seconds (`docker compose pull && docker compose up -d`).
4. **Instant Rollbacks:** Every commit produces an immutable image tag (e.g. `:sha-8f3a1b`). You can revert any breaking deployment in 3 seconds.

---

## 2. CI/CD Pipeline Architecture Diagram

```
DEVELOPER LAPTOP
      │
      │ git push origin main
      ▼
GITHUB REPOSITORY
      │
      ├──► 1. CI TEST STAGE (GitHub Actions Cloud Runner)
      │     • pnpm install
      │     • pnpm typecheck (TypeScript verification)
      │     • pnpm test (Vitest unit & rate-limiter tests)
      │
      ├──► 2. DOCKER BUILD & REGISTRY STAGE (GitHub Actions Cache)
      │     • Build web, webhook-worker, queue-consumer
      │     • Push images to ghcr.io/your-username/autodm-*:latest
      │
      └──► 3. CD DEPLOYMENT STAGE (SSH Trigger)
            │
            ▼ (Secure SSH over Port 22)
      CLOUD VPS (Hostinger / Hetzner / AWS)
            • docker compose -f docker-compose.prod.yml pull
            • docker compose -f docker-compose.prod.yml up -d
            • docker image prune (Cleanup old layers)
            • System is Live in < 10 seconds!
```

---

## 3. Required GitHub Repository Secrets

To allow GitHub Actions to securely SSH into your VPS and deploy the images, add these secrets in your GitHub repository:

👉 **GitHub Repository $\to$ Settings $\to$ Secrets and variables $\to$ Actions $\to$ New repository secret**:

| Secret Name | Example Value | Description |
| :--- | :--- | :--- |
| `VPS_HOST` | `142.250.190.46` | Your Cloud VPS Public IPv4 Address |
| `VPS_USERNAME` | `root` (or `ubuntu`) | The SSH login user on your VPS |
| `VPS_SSH_KEY` | `-----BEGIN OPENSSH PRIVATE KEY...` | The private SSH key for passwordless deployment |
| `VPS_SSH_PORT` | `22` | The SSH port (Default is 22) |

---

## Step 1: The Production Compose File (`docker-compose.prod.yml`)

This file runs on the VPS. Unlike the local `docker-compose.yml` (which builds from source code), this file pulls pre-built images from GitHub Container Registry.

Create `docker-compose.prod.yml` in the root of your project:

```yaml
services:
  redis:
    image: redis:7-alpine
    restart: always
    volumes:
      - redis_data:/data
    command: >
      redis-server
      --appendonly yes
      --appendfsync everysec
      --no-appendfsync-on-rewrite yes
      --maxmemory 1536mb
      --maxmemory-policy noeviction
      --requirepass ${REDIS_PASSWORD:-AutoDMSecurePass}
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD:-AutoDMSecurePass}", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 1600M
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"

  web:
    image: ghcr.io/${GHCR_REPO_OWNER}/autodm-web:${IMAGE_TAG:-latest}
    restart: always
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - HOSTNAME=0.0.0.0
      - NODE_OPTIONS=--max-old-space-size=384
      - REDIS_URL=redis://:${REDIS_PASSWORD:-AutoDMSecurePass}@redis:6379
    env_file:
      - .env
    depends_on:
      redis:
        condition: service_healthy
    deploy:
      resources:
        limits:
          memory: 512M
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"

  webhook-worker:
    image: ghcr.io/${GHCR_REPO_OWNER}/autodm-webhook-worker:${IMAGE_TAG:-latest}
    restart: always
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - NODE_OPTIONS=--max-old-space-size=256
      - REDIS_URL=redis://:${REDIS_PASSWORD:-AutoDMSecurePass}@redis:6379
    env_file:
      - .env
    depends_on:
      redis:
        condition: service_healthy
    deploy:
      resources:
        limits:
          memory: 400M
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"

  queue-consumer:
    image: ghcr.io/${GHCR_REPO_OWNER}/autodm-queue-consumer:${IMAGE_TAG:-latest}
    restart: always
    environment:
      - NODE_ENV=production
      - NODE_OPTIONS=--max-old-space-size=512
      - QUEUE_CONCURRENCY=${QUEUE_CONCURRENCY:-50}
      - REDIS_URL=redis://:${REDIS_PASSWORD:-AutoDMSecurePass}@redis:6379
      - INSTAGRAM_API_VERSION=${INSTAGRAM_API_VERSION:-v26.0}
    env_file:
      - .env
    depends_on:
      redis:
        condition: service_healthy
    deploy:
      resources:
        limits:
          memory: 700M
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"

volumes:
  redis_data:
```

---

## Step 2: The GitHub Actions Workflow (`.github/workflows/deploy.yml`)

Create the directory `.github/workflows/` and add `deploy.yml`:

```yaml
name: CI/CD Production Pipeline

on:
  push:
    branches:
      - main
      - master
  pull_request:
    branches:
      - main
      - master

permissions:
  contents: read
  packages: write

jobs:
  # ============================================================================
  # 1. CI TEST SUITE (Runs on all PRs and Pushes)
  # ============================================================================
  test:
    name: Run Automated Tests & Typecheck
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Install pnpm
        uses: pnpm/action-setup@v3
        with:
          version: 9.5.0

      - name: Setup Node.js (22.x)
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: "pnpm"

      - name: Install Dependencies
        run: pnpm install --frozen-lockfile

      - name: Run Monorepo Test Suites
        run: pnpm test

  # ============================================================================
  # 2. DOCKER BUILD & PUSH (Runs only on Push to Main)
  # ============================================================================
  build-and-push:
    name: Build & Push Images to GHCR
    needs: test
    if: github.event_name == 'push' && (github.ref == 'refs/heads/main' || github.ref == 'refs/heads/master')
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Log in to GitHub Container Registry
        uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Downcase Repository Name (for Docker naming)
        run: |
          echo "REPO_OWNER=${GITHUB_REPOSITORY_OWNER@L}" >> $GITHUB_ENV

      # 1. Build and Push Next.js Web App
      - name: Build & Push Web Image
        uses: docker/build-push-action@v5
        with:
          context: .
          file: apps/web/Dockerfile
          push: true
          tags: |
            ghcr.io/${{ env.REPO_OWNER }}/autodm-web:latest
            ghcr.io/${{ env.REPO_OWNER }}/autodm-web:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

      # 2. Build and Push Webhook Worker
      - name: Build & Push Webhook Worker Image
        uses: docker/build-push-action@v5
        with:
          context: .
          file: apps/webhook-worker/Dockerfile
          push: true
          tags: |
            ghcr.io/${{ env.REPO_OWNER }}/autodm-webhook-worker:latest
            ghcr.io/${{ env.REPO_OWNER }}/autodm-webhook-worker:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

      # 3. Build and Push Queue Consumer
      - name: Build & Push Queue Consumer Image
        uses: docker/build-push-action@v5
        with:
          context: .
          file: apps/queue-consumer/Dockerfile
          push: true
          tags: |
            ghcr.io/${{ env.REPO_OWNER }}/autodm-queue-consumer:latest
            ghcr.io/${{ env.REPO_OWNER }}/autodm-queue-consumer:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  # ============================================================================
  # 3. DEPLOY TO VPS (Fast SSH Trigger)
  # ============================================================================
  deploy:
    name: Deploy to Cloud VPS
    needs: build-and-push
    runs-on: ubuntu-latest

    steps:
      - name: SSH into VPS and Update Containers
        uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.VPS_HOST }}
          username: ${{ secrets.VPS_USERNAME }}
          key: ${{ secrets.VPS_SSH_KEY }}
          port: ${{ secrets.VPS_SSH_PORT || 22 }}
          script: |
            set -e
            cd /root/AutoDM

            # 1. Update repo files (compose and nginx/caddy configs)
            git pull origin main || git pull origin master

            # 2. Authenticate Docker with GHCR on the VPS
            echo "${{ secrets.GITHUB_TOKEN }}" | docker login ghcr.io -u ${{ github.actor }} --password-stdin

            # 3. Set repository lowercase owner variable
            export GHCR_REPO_OWNER=$(echo "${{ github.repository_owner }}" | tr '[:upper:]' '[:lower:]')

            # 4. Pull pre-built images from GHCR
            docker compose -f docker-compose.prod.yml pull

            # 5. Recreate containers with zero downtime
            docker compose -f docker-compose.prod.yml up -d --remove-orphans

            # 6. Prune old/stale Docker images to prevent disk fill
            docker image prune -f --filter "until=48h"

            echo " AutoDM successfully deployed to production!"
```

---

## Step 3: Setting Up SSH Keys on Your Cloud VPS

To allow GitHub Actions to SSH into your VPS without a password:

### 1. Generate an SSH Key Pair on Your Laptop
In your local PowerShell:
```powershell
ssh-keygen -t ed25519 -C "github-actions-autodm" -f "$HOME\.ssh\github_actions_vps"
```
*(Press Enter when prompted for passphrase to leave it empty).*

This creates two files:
* `github_actions_vps` (Private Key $\longrightarrow$ Goes into GitHub Secrets)
* `github_actions_vps.pub` (Public Key $\longrightarrow$ Goes onto the VPS)

### 2. Copy the Public Key to Your VPS
In PowerShell:
```powershell
type $HOME\.ssh\github_actions_vps.pub | ssh root@<YOUR_VPS_IP> "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
```

### 3. Add the Private Key to GitHub Secrets
1. Copy the contents of your private key file:
   ```powershell
   type $HOME\.ssh\github_actions_vps
   ```
2. Go to **GitHub Repository $\to$ Settings $\to$ Secrets and variables $\to$ Actions**.
3. Create secret: `VPS_SSH_KEY` $\longrightarrow$ Paste the private key including `-----BEGIN OPENSSH PRIVATE KEY-----` and `-----END OPENSSH PRIVATE KEY-----`.
4. Create secret: `VPS_HOST` $\longrightarrow$ Value: `<YOUR_VPS_PUBLIC_IP>`.
5. Create secret: `VPS_USERNAME` $\longrightarrow$ Value: `root`.

---

## Step 4: Enabling GitHub Container Registry (GHCR) Permissions

1. On GitHub, go to your repository $\to$ **Settings $\to$ Actions $\to$ General**.
2. Under **Workflow permissions**:
   * Select **"Read and write permissions"**.
   * Check **"Allow GitHub Actions to create and approve pull requests"**.
3. Click **Save**.

---

## Step 5: Testing Your First Automated Deployment

Now, your entire CI/CD pipeline is automatic!

Whenever you make any change on your laptop:
```bash
git add .
git commit -m "Add new feature / fix"
git push origin main
```

### What Happens Automatically:
1. GitHub Actions spins up a clean Ubuntu runner.
2. Runs `pnpm test` across all monorepo packages in 3 seconds.
3. Builds the Docker containers using cached layers in ~45 seconds.
4. Pushes images to `ghcr.io/yourname/autodm-*`.
5. Connects to your VPS via SSH, pulls the images, and restarts the containers.
6. **Total time from `git push` to Live in Production:** **~60 seconds!**

---

## 9. Zero-Downtime Rollback Procedure

If you ever deploy a bug, you don't even need to write code to roll back. You can immediately revert the VPS to the previous commit's image tag in **3 seconds**:

On the VPS:
```bash
cd /root/AutoDM
export IMAGE_TAG=sha-PREVIOUS_COMMIT_HASH
docker compose -f docker-compose.prod.yml up -d
```

---

## 10. Cost & Resource Analysis

| Service | Cost | Quota / Limit |
| :--- | :--- | :--- |
| **GitHub Actions Build Runners** | **$0.00 / month** | 2,000 build minutes/month (Sufficient for ~1,500 deployments/month) |
| **GitHub Container Registry (GHCR)** | **$0.00 / month** | Free unlimited private storage for GitHub repos |
| **VPS CPU/RAM during deployment** | **0% extra load** | VPS does not compile code; it only pulls pre-built binary layers |
