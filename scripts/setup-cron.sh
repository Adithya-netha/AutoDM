#!/usr/bin/env bash
# ==============================================================================
# Drop Autopilot — Cron Maintenance Setup
# ==============================================================================
# Usage:
#   bash ./scripts/setup-cron.sh
# Description:
#   Installs a daily cron job on the VPS running at 03:00 UTC.
#   Ensures regular snapshots, 90-day archive rotation, and dead container cleanup
#   even during long periods without redeployments.
# ==============================================================================

set -eo pipefail

BASE_DIR="${DROP_AUTOPILOT_DIR:-$HOME/drop-autopilot}"
SCRIPT_PATH="${BASE_DIR}/scripts/archive-logs.sh"
LOG_PATH="${BASE_DIR}/logs/maintenance.log"

if [ ! -f "${SCRIPT_PATH}" ]; then
  echo "Error: ${SCRIPT_PATH} does not exist. Make sure scripts are deployed to ${BASE_DIR}/scripts/"
  exit 1
fi

chmod +x "${SCRIPT_PATH}"
mkdir -p "${BASE_DIR}/logs"

CRON_JOB="0 3 * * * /bin/bash ${SCRIPT_PATH} >> ${LOG_PATH} 2>&1"

# Check if job already exists in crontab
CURRENT_CRON=$(crontab -l 2>/dev/null || true)

if echo "${CURRENT_CRON}" | grep -Fq "${SCRIPT_PATH}"; then
  echo "[CRON] Maintenance job is already installed in crontab."
else
  (echo "${CURRENT_CRON}"; echo "${CRON_JOB}") | crontab -
  echo "[CRON] Successfully installed daily maintenance cron job (runs daily at 03:00 UTC)."
  echo "  Job: ${CRON_JOB}"
fi
