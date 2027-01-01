#!/usr/bin/env bash
set -Eeuo pipefail
APP_NAME="nextradefinx"
RUNTIME_ROOT="${NEXTRADE_RUNTIME_ROOT:-$HOME/izakhono-runtime}"
RELEASE_ROOT="${NEXTRADE_RELEASE_ROOT:-$RUNTIME_ROOT/${APP_NAME}-releases}"
CURRENT_LINK="${NEXTRADE_CURRENT_LINK:-$RUNTIME_ROOT/$APP_NAME}"
PORT="${NEXTRADE_PORT:-3000}"
SERVICE="${NEXTRADE_SERVICE:-$APP_NAME}"
SOURCE_ROOT="$(cd "$(dirname "$BASH_SOURCE")/.." && pwd)"
STATE_ROOT="${NEXTRADE_STATE_ROOT:-$RUNTIME_ROOT/${APP_NAME}-state}"
LOG_FILE="$STATE_ROOT/$APP_NAME.log"
PID_FILE="$STATE_ROOT/$APP_NAME.pid"
HEALTH_URL="http://127.0.0.1:$PORT/api/status"
need() { command -v "$1" >/dev/null 2>&1 || { echo "[STOP] Required command missing: $1" >&2; exit 2; }; }
for cmd in rsync npm node curl git; do need "$cmd"; done
git -C "$SOURCE_ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "[STOP] Deploy only from a verified Git checkout." >&2; exit 2; }
REVISION="${NEXTRADE_RELEASE_REVISION:-$(git -C "$SOURCE_ROOT" rev-parse HEAD)}"
printf '%s' "$REVISION" | grep -Eq '^[0-9a-f]{40}$' || { echo "[STOP] Release revision must be a 40-character commit SHA." >&2; exit 2; }
ACTUAL_REVISION="$(git -C "$SOURCE_ROOT" rev-parse HEAD)"
[ "$ACTUAL_REVISION" = "$REVISION" ] || { echo "[STOP] Requested revision does not match checked-out source." >&2; exit 2; }
mkdir -p "$RELEASE_ROOT" "$STATE_ROOT" "$RUNTIME_ROOT"
chmod 700 "$STATE_ROOT"
RELEASE_DIR="$RELEASE_ROOT/$REVISION"
[ ! -e "$RELEASE_DIR" ] || { echo "[STOP] Immutable release already exists: $RELEASE_DIR" >&2; exit 3; }
if [ -e "$CURRENT_LINK" ] && [ ! -L "$CURRENT_LINK" ]; then echo "[STOP] Current runtime path exists but is not a symlink; migrate explicitly." >&2; exit 3; fi
STAGE_DIR="$RELEASE_ROOT/.staging-$REVISION-$$"
PREVIOUS_TARGET=""
if [ -L "$CURRENT_LINK" ]; then PREVIOUS_TARGET="$(readlink -f "$CURRENT_LINK" || true)"; fi
SWITCHED=0
SERVICE_MODE="process"
rollback() {
  local rc=$?
  trap - ERR
  if [ "$SWITCHED" -eq 1 ]; then
    echo "[ROLLBACK] Restoring previous release." >&2
    if [ -n "$PREVIOUS_TARGET" ] && [ -d "$PREVIOUS_TARGET" ]; then
      ln -s "$PREVIOUS_TARGET" "$CURRENT_LINK.rollback.$$"
      mv -Tf "$CURRENT_LINK.rollback.$$" "$CURRENT_LINK"
      if [ "$SERVICE_MODE" = systemd ]; then systemctl --user restart "$SERVICE" || true
      else
        if [ -f "$PID_FILE" ]; then old_pid="$(cat "$PID_FILE" || true)"; [ -z "$old_pid" ] || kill "$old_pid" 2>/dev/null || true; fi
        (cd "$CURRENT_LINK" && nohup env NODE_ENV=production PORT="$PORT" HOSTNAME=127.0.0.1 node server.js >>"$LOG_FILE" 2>&1 & echo $! > "$PID_FILE")
      fi
    else
      echo "[ROLLBACK] No previous release; stopping the failed service." >&2
      if [ "$SERVICE_MODE" = systemd ]; then
        systemctl --user stop "$SERVICE" || true
      elif [ -f "$PID_FILE" ]; then
        failed_pid="$(cat "$PID_FILE" || true)"
        [ -z "$failed_pid" ] || kill "$failed_pid" 2>/dev/null || true
      fi
    fi
  fi
  rm -rf "$STAGE_DIR"
  exit "$rc"
}
trap rollback ERR
mkdir "$STAGE_DIR"
rsync -a --delete --exclude='.git' --exclude='node_modules' --exclude='.next' --exclude='.env' --exclude='.env.*' --exclude='*.log' "$SOURCE_ROOT/" "$STAGE_DIR/"
cd "$STAGE_DIR"
npm install --no-audit --no-fund
npm run build
[ -f "$STAGE_DIR/.next/standalone/server.js" ] || { echo "[FAIL] Next.js standalone server artifact is missing." >&2; false; }
mkdir -p "$STAGE_DIR/.next"
rsync -a "$STAGE_DIR/.next/static/" "$STAGE_DIR/.next/standalone/.next/static/"
if [ -d "$STAGE_DIR/public" ]; then mkdir -p "$STAGE_DIR/.next/standalone/public"; rsync -a "$STAGE_DIR/public/" "$STAGE_DIR/.next/standalone/public/"; fi
mv "$STAGE_DIR" "$RELEASE_DIR"
ln -s "$RELEASE_DIR" "$CURRENT_LINK.next.$$"
mv -Tf "$CURRENT_LINK.next.$$" "$CURRENT_LINK"
SWITCHED=1
if command -v systemctl >/dev/null 2>&1 && systemctl --user cat "$SERVICE" >/dev/null 2>&1; then
  SERVICE_MODE="systemd"
  systemctl --user restart "$SERVICE"
else
  SERVICE_MODE="process"
  if [ -f "$PID_FILE" ]; then
    old_pid="$(cat "$PID_FILE" || true)"
    if [ -n "$old_pid" ] && kill -0 "$old_pid" 2>/dev/null; then
      kill "$old_pid"
      for _ in $(seq 1 10); do kill -0 "$old_pid" 2>/dev/null || break; sleep 1; done
      kill -0 "$old_pid" 2>/dev/null && kill -9 "$old_pid" || true
    fi
  fi
  (cd "$CURRENT_LINK" && nohup env NODE_ENV=production PORT="$PORT" HOSTNAME=127.0.0.1 node server.js >>"$LOG_FILE" 2>&1 & echo $! > "$PID_FILE")
fi
HEALTH_OK=0
for _ in $(seq 1 30); do
  if curl --fail --silent "$HEALTH_URL" | node -e '
    let s=""; process.stdin.on("data",d=>s+=d).on("end",()=>{
      try { const v=JSON.parse(s); if(v.webApp==="application-responding" && v.simulation===true && v.liveExecution===false) process.exit(0); } catch {}
      process.exit(1);
    });
  '; then HEALTH_OK=1; break; fi
  sleep 2
done
[ "$HEALTH_OK" -eq 1 ] || { echo "[FAIL] Release health gate failed: $HEALTH_URL" >&2; [ ! -f "$LOG_FILE" ] || tail -100 "$LOG_FILE" >&2; false; }
printf '%s\n' "application=$APP_NAME" "revision=$REVISION" "release=$RELEASE_DIR" "previous_release=${PREVIOUS_TARGET:-none}" "health=PASS" "live_execution=false" > "$STATE_ROOT/last-deployment.txt"
chmod 600 "$STATE_ROOT/last-deployment.txt"
trap - ERR
echo "[PASS] NexTradeFinX release $REVISION is healthy on the IZAKHONO-owned runtime."
echo "[PASS] Previous release retained for rollback: ${PREVIOUS_TARGET:-none}"
echo "[HOLD] Live trading remains disabled."
 || { echo "[STOP] Release revision must be a 40-character commit SHA." >&2; exit 2; }
ACTUAL_REVISION="$(git -C "$SOURCE_ROOT" rev-parse HEAD)"
[ "$ACTUAL_REVISION" = "$REVISION" ] || { echo "[STOP] Requested revision does not match checked-out source." >&2; exit 2; }
mkdir -p "$RELEASE_ROOT" "$STATE_ROOT" "$RUNTIME_ROOT"
chmod 700 "$STATE_ROOT"
RELEASE_DIR="$RELEASE_ROOT/$REVISION"
[ ! -e "$RELEASE_DIR" ] || { echo "[STOP] Immutable release already exists: $RELEASE_DIR" >&2; exit 3; }
if [ -e "$CURRENT_LINK" ] && [ ! -L "$CURRENT_LINK" ]; then echo "[STOP] Current runtime path exists but is not a symlink; migrate explicitly." >&2; exit 3; fi
STAGE_DIR="$RELEASE_ROOT/.staging-$REVISION-$$"
PREVIOUS_TARGET=""
if [ -L "$CURRENT_LINK" ]; then PREVIOUS_TARGET="$(readlink -f "$CURRENT_LINK" || true)"; fi
SWITCHED=0
SERVICE_MODE="process"
rollback() {
  local rc=$?
  trap - ERR
  if [ "$SWITCHED" -eq 1 ]; then
    echo "[ROLLBACK] Restoring previous release." >&2
    if [ -n "$PREVIOUS_TARGET" ] && [ -d "$PREVIOUS_TARGET" ]; then
      ln -s "$PREVIOUS_TARGET" "$CURRENT_LINK.rollback.$$"
      mv -Tf "$CURRENT_LINK.rollback.$$" "$CURRENT_LINK"
      if [ "$SERVICE_MODE" = systemd ]; then systemctl --user restart "$SERVICE" || true
      else
        if [ -f "$PID_FILE" ]; then old_pid="$(cat "$PID_FILE" || true)"; [ -z "$old_pid" ] || kill "$old_pid" 2>/dev/null || true; fi
        (cd "$CURRENT_LINK" && nohup env NODE_ENV=production PORT="$PORT" HOSTNAME=127.0.0.1 node server.js >>"$LOG_FILE" 2>&1 & echo $! > "$PID_FILE")
      fi
    else
      echo "[ROLLBACK] No previous release; service left stopped." >&2
      if [ "$SERVICE_MODE" = systemd ]; then systemctl --user stop "$SERVICE" || true; fi
    fi
  fi
  rm -rf "$STAGE_DIR"
  exit "$rc"
}
trap rollback ERR
mkdir "$STAGE_DIR"
rsync -a --delete --exclude='.git' --exclude='node_modules' --exclude='.next' --exclude='.env' --exclude='.env.*' --exclude='!.env.example' --exclude='*.log' "$SOURCE_ROOT/" "$STAGE_DIR/"
cd "$STAGE_DIR"
npm install --no-audit --no-fund
npm run build
[ -f "$STAGE_DIR/.next/standalone/server.js" ] || { echo "[FAIL] Next.js standalone server artifact is missing." >&2; false; }
mkdir -p "$STAGE_DIR/.next"
rsync -a "$STAGE_DIR/.next/static/" "$STAGE_DIR/.next/standalone/.next/static/"
if [ -d "$STAGE_DIR/public" ]; then mkdir -p "$STAGE_DIR/.next/standalone/public"; rsync -a "$STAGE_DIR/public/" "$STAGE_DIR/.next/standalone/public/"; fi
mv "$STAGE_DIR" "$RELEASE_DIR"
ln -s "$RELEASE_DIR" "$CURRENT_LINK.next.$$"
mv -Tf "$CURRENT_LINK.next.$$" "$CURRENT_LINK"
SWITCHED=1
if command -v systemctl >/dev/null 2>&1 && systemctl --user cat "$SERVICE" >/dev/null 2>&1; then
  SERVICE_MODE="systemd"
  systemctl --user restart "$SERVICE"
else
  SERVICE_MODE="process"
  if [ -f "$PID_FILE" ]; then
    old_pid="$(cat "$PID_FILE" || true)"
    if [ -n "$old_pid" ] && kill -0 "$old_pid" 2>/dev/null; then
      kill "$old_pid"
      for _ in $(seq 1 10); do kill -0 "$old_pid" 2>/dev/null || break; sleep 1; done
      kill -0 "$old_pid" 2>/dev/null && kill -9 "$old_pid" || true
    fi
  fi
  (cd "$CURRENT_LINK" && nohup env NODE_ENV=production PORT="$PORT" HOSTNAME=127.0.0.1 node server.js >>"$LOG_FILE" 2>&1 & echo $! > "$PID_FILE")
fi
HEALTH_OK=0
for _ in $(seq 1 30); do
  if curl --fail --silent "$HEALTH_URL" | node -e '
    let s=""; process.stdin.on("data",d=>s+=d).on("end",()=>{
      try { const v=JSON.parse(s); if(v.webApp==="application-responding" && v.simulation===true && v.liveExecution===false) process.exit(0); } catch {}
      process.exit(1);
    });
  '; then HEALTH_OK=1; break; fi
  sleep 2
done
[ "$HEALTH_OK" -eq 1 ] || { echo "[FAIL] Release health gate failed: $HEALTH_URL" >&2; [ ! -f "$LOG_FILE" ] || tail -100 "$LOG_FILE" >&2; false; }
printf '%s\n' "application=$APP_NAME" "revision=$REVISION" "release=$RELEASE_DIR" "previous_release=${PREVIOUS_TARGET:-none}" "health=PASS" "live_execution=false" > "$STATE_ROOT/last-deployment.txt"
chmod 600 "$STATE_ROOT/last-deployment.txt"
trap - ERR
echo "[PASS] NexTradeFinX release $REVISION is healthy on the IZAKHONO-owned runtime."
echo "[PASS] Previous release retained for rollback: ${PREVIOUS_TARGET:-none}"
echo "[HOLD] Live trading remains disabled."
