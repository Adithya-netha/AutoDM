#!/usr/bin/env bash
# ==============================================================================
# Drop Autopilot — Zero Log Loss Archiver & Maintenance Engine
# ==============================================================================
# Description:
#   Dumps timestamped logs from all active services before container recreation,
#   compresses them with maximum gzip (-9), prunes archives older than 90 days,
#   and cleans up dead lingering containers to protect VPS disk and RAM.
# ==============================================================================

set -eo pipefail

BASE_DIR="${DROP_AUTOPILOT_DIR:-$HOME/drop-autopilot}"
ARCHIVE_DIR="${BASE_DIR}/logs/archive"
COMPOSE_FILE="${BASE_DIR}/docker-compose.prod.yml"
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
RETENTION_DAYS="${LOG_RETENTION_DAYS:-90}"

# Ensure archive directory exists
mkdir -p "${ARCHIVE_DIR}"

echo "======================================================================"
echo "[$(date -Iseconds)] [LOG ARCHIVE] Starting pre-restart archive..."
echo "======================================================================"

# Services managed by docker-compose.prod.yml
SERVICES=("web" "webhook-worker" "queue-consumer" "redis")

for svc in "${SERVICES[@]}"; do
  # Check if container exists (running or stopped)
  CID=$(docker compose -f "${COMPOSE_FILE}" ps -q "${svc}" 2>/dev/null || true)
  if [ -n "${CID}" ]; then
    ARCHIVE_FILE="${ARCHIVE_DIR}/${svc}_${TIMESTAMP}.log.gz"
    echo "-> Archiving logs for service: ${svc} (CID: ${CID})..."
    
    # Stream logs with ISO timestamps directly to gzip -9
    docker compose -f "${COMPOSE_FILE}" logs --no-color --timestamps "${svc}" 2>&1 | gzip -9 > "${ARCHIVE_FILE}" || true
    
    # Check if the file is empty (an empty gzip stream is <= 35 bytes)
    FILESIZE=$(stat -c%s "${ARCHIVE_FILE}" 2>/dev/null || stat -f%z "${ARCHIVE_FILE}" 2>/dev/null || wc -c < "${ARCHIVE_FILE}" 2>/dev/null || echo 0)
    if [ "${FILESIZE}" -le 35 ]; then
      rm -f "${ARCHIVE_FILE}"
      echo "   (No active logs found for ${svc}, discarded empty archive)"
    else
      ARCHIVE_SIZE=$(du -h "${ARCHIVE_FILE}" | cut -f1)
      echo "   [SAVED] $(basename "${ARCHIVE_FILE}") (${ARCHIVE_SIZE})"
    fi
  else
    echo "-> Service '${svc}' has no existing container. Skipping."
  fi
done

# ------------------------------------------------------------------------------
# Auto-Pruning: Purge archives older than 90 days to protect disk space
# ------------------------------------------------------------------------------
echo "----------------------------------------------------------------------"
echo "[PRUNE] Cleaning up archives older than ${RETENTION_DAYS} days in ${ARCHIVE_DIR}..."
PRUNED_FILES=$(find "${ARCHIVE_DIR}" -type f -name "*.log.gz" -mtime "+${RETENTION_DAYS}" -print -delete 2>/dev/null || true)

if [ -n "${PRUNED_FILES}" ]; then
  PRUNED_COUNT=$(echo "${PRUNED_FILES}" | wc -l)
  echo "   [PRUNED] Removed ${PRUNED_COUNT} expired log archives (> ${RETENTION_DAYS} days)."
else
  echo "   [PRUNED] No expired log archives found."
fi

# ------------------------------------------------------------------------------
# RAM & Container Health: Remove lingering stopped/dead containers
# ------------------------------------------------------------------------------
echo "----------------------------------------------------------------------"
echo "[HEALTH] Pruning lingering dead containers..."
docker container prune -f || true

echo "======================================================================"
echo "[$(date -Iseconds)] [LOG ARCHIVE] Complete. Historical logs secured."
echo "======================================================================"
