#!/usr/bin/env bash
# ==============================================================================
# Drop Autopilot — Local Log Retrieval Script (Bash / WSL / macOS)
# ==============================================================================
# Usage:
#   ./scripts/fetch-logs.sh [options]
# Options:
#   --latest          Fetch only the most recent archive per service
#   --service <name>  Filter by service (web, webhook-worker, queue-consumer, redis)
#   --days <N>        Fetch archives modified in the last N days
#   --all             Fetch all archives
#   --host <host>     VPS Host (defaults to $VPS_HOST from .env)
#   --user <user>     VPS User (defaults to $VPS_USERNAME from .env)
#   --dest <dir>      Local destination directory (defaults to ./logs/archive)
# ==============================================================================

set -eo pipefail

HOST=""
USER=""
KEY_PATH=""
PORT="22"
SERVICE=""
LATEST=false
DAYS=0
ALL=false
DEST_DIR="./logs/archive"

# 1. Load .env if present
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs -0 2>/dev/null || true)
fi

HOST="${VPS_HOST:-}"
USER="${VPS_USERNAME:-}"
PORT="${VPS_SSH_PORT:-22}"
KEY_PATH="${VPS_SSH_KEY_PATH:-}"

# Parse command-line flags
while [[ $# -gt 0 ]]; do
  case "$1" in
    --host) HOST="$2"; shift 2 ;;
    --user) USER="$2"; shift 2 ;;
    --key) KEY_PATH="$2"; shift 2 ;;
    --port) PORT="$2"; shift 2 ;;
    --service) SERVICE="$2"; shift 2 ;;
    --latest) LATEST=true; shift ;;
    --days) DAYS="$2"; shift 2 ;;
    --all) ALL=true; shift ;;
    --dest) DEST_DIR="$2"; shift 2 ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

if [ -z "$HOST" ]; then
  echo "Error: VPS Host is required! Pass --host <ip/domain> or define VPS_HOST in .env"
  exit 1
fi

SSH_TARGET="${HOST}"
if [ -n "$USER" ]; then
  SSH_TARGET="${USER}@${HOST}"
fi

SSH_OPTS=(-p "$PORT" -o StrictHostKeyChecking=accept-new)
SCP_OPTS=(-P "$PORT" -o StrictHostKeyChecking=accept-new)

if [ -n "$KEY_PATH" ] && [ -f "$KEY_PATH" ]; then
  SSH_OPTS+=(-i "$KEY_PATH")
  SCP_OPTS+=(-i "$KEY_PATH")
fi

mkdir -p "$DEST_DIR"
REMOTE_DIR="~/drop-autopilot/logs/archive"
PATTERN="*.log.gz"
if [ -n "$SERVICE" ]; then
  PATTERN="${SERVICE}_*.log.gz"
fi

echo "======================================================================"
echo " [FETCH LOGS] Connecting to ${SSH_TARGET}:${PORT}..."
echo " Destination: ${DEST_DIR}"
echo "======================================================================"

FILES_TO_FETCH=()

if [ "$LATEST" = true ]; then
  SERVICES=("web" "webhook-worker" "queue-consumer" "redis")
  if [ -n "$SERVICE" ]; then SERVICES=("$SERVICE"); fi
  for s in "${SERVICES[@]}"; do
    FILE=$(ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "ls -1t ${REMOTE_DIR}/${s}_*.log.gz 2>/dev/null | head -n 1" || true)
    if [ -n "$FILE" ]; then FILES_TO_FETCH+=("$FILE"); fi
  done
elif [ "$DAYS" -gt 0 ]; then
  while IFS= read -r line; do
    if [ -n "$line" ]; then FILES_TO_FETCH+=("$line"); fi
  done < <(ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "find ${REMOTE_DIR} -name '${PATTERN}' -type f -mtime -${DAYS} 2>/dev/null" || true)
elif [ "$ALL" = true ]; then
  while IFS= read -r line; do
    if [ -n "$line" ]; then FILES_TO_FETCH+=("$line"); fi
  done < <(ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "find ${REMOTE_DIR} -name '${PATTERN}' -type f 2>/dev/null" || true)
else
  # Default: last 24h
  while IFS= read -r line; do
    if [ -n "$line" ]; then FILES_TO_FETCH+=("$line"); fi
  done < <(ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "find ${REMOTE_DIR} -name '${PATTERN}' -type f -mtime -1 2>/dev/null" || true)
  if [ ${#FILES_TO_FETCH[@]} -eq 0 ]; then
    while IFS= read -r line; do
      if [ -n "$line" ]; then FILES_TO_FETCH+=("$line"); fi
    done < <(ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "ls -1t ${REMOTE_DIR}/${PATTERN} 2>/dev/null | head -n 4" || true)
  fi
fi

if [ ${#FILES_TO_FETCH[@]} -eq 0 ]; then
  echo "No log archives matched your criteria on ${SSH_TARGET}."
  exit 0
fi

echo "Found ${#FILES_TO_FETCH[@]} archive(s) to download:"
for f in "${FILES_TO_FETCH[@]}"; do
  echo " - $f"
done

echo ""
echo "Downloading and extracting archives..."
for f in "${FILES_TO_FETCH[@]}"; do
  LOCAL_FILE="${DEST_DIR}/$(basename "$f")"
  scp "${SCP_OPTS[@]}" "${SSH_TARGET}:${f}" "${LOCAL_FILE}"
  echo " [OK] Downloaded: $(basename "$f")"
  if gzip -d -f "${LOCAL_FILE}" 2>/dev/null; then
    echo "   -> Extracted to $(basename "${LOCAL_FILE}" .gz) (cleaned up .gz)"
  fi
done

echo ""
echo "======================================================================"
echo " Successfully downloaded archives to: ${DEST_DIR}"
echo " Inspect using: gzip -dc ${DEST_DIR}/<file>.log.gz | less"
echo " Or grep directly: zgrep 'pattern' ${DEST_DIR}/*.log.gz"
echo "======================================================================"
