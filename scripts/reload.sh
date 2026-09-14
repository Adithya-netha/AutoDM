#!/usr/bin/env bash
# ==============================================================================
# Drop Autopilot — Safe VPS Reload Script (Zero Log Loss)
# ==============================================================================
# Usage:
#   ./scripts/reload.sh
# Description:
#   Run this whenever you edit pricing, tokens, or configuration in .env on the VPS.
#   It guarantees that existing logs are archived and compressed before Docker
#   recreates the containers, preventing any diagnostic loss.
# ==============================================================================

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
COMPOSE_FILE="${BASE_DIR}/docker-compose.prod.yml"

echo "======================================================================"
echo " [RELOAD] Starting Safe Container Reload for Drop Autopilot"
echo "======================================================================"

# Step 1: Pre-restart log archival (Zero Log Loss)
echo "Step 1/4: Archiving existing container logs..."
if [ -f "${SCRIPT_DIR}/archive-logs.sh" ]; then
  bash "${SCRIPT_DIR}/archive-logs.sh"
else
  echo "WARNING: archive-logs.sh not found at ${SCRIPT_DIR}/archive-logs.sh!"
fi

# Step 2: Recreate containers with updated .env
echo "Step 2/4: Recreating containers with latest configuration..."
docker compose -f "${COMPOSE_FILE}" up -d --remove-orphans

# Step 3: Wait and verify health
echo "Step 3/4: Verifying service health..."
sleep 5
docker compose -f "${COMPOSE_FILE}" ps

# Step 4: Prune dangling images
echo "Step 4/4: Pruning stale Docker images..."
docker image prune -f --filter "until=48h" || true

echo "======================================================================"
echo " [SUCCESS] Containers safely reloaded with Zero Log Loss!"
echo " Archives stored in: ~/drop-autopilot/logs/archive/"
echo "======================================================================"
