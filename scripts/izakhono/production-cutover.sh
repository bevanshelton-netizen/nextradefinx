#!/usr/bin/env bash
set -euo pipefail

# NexTradeFinX cutover adapter. NODE01 is a software identity; runtime_host is separate.
fail(){ echo "[FAIL] $*" >&2; exit 10; }
pass(){ echo "[PASS] $*"; }

REVISION="${IZAKHONO_RELEASE_REVISION:-}"
PUBLIC_URL="${IZAKHONO_PUBLIC_URL:-}"
STATE_ROOT="${IZAKHONO_STATE_ROOT:-}"
CONTRACT="${IZAKHONO_RELEASE_CONTRACT:-}"
BINDING="${IZAKHONO_RUNTIME_BINDING_FILE:-}"
REGISTRY="${IZAKHONO_OCI_REGISTRY:-}"
DEPLOY_ADAPTER="${IZAKHONO_RUNTIME_DEPLOY_ADAPTER:-}"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --revision) [ "$#" -ge 2 ] || fail "missing --revision value"; REVISION="$2"; shift 2;;
    --public-url) [ "$#" -ge 2 ] || fail "missing --public-url value"; PUBLIC_URL="$2"; shift 2;;
    --state-root) [ "$#" -ge 2 ] || fail "missing --state-root value"; STATE_ROOT="$2"; shift 2;;
    --release-contract) [ "$#" -ge 2 ] || fail "missing --release-contract value"; CONTRACT="$2"; shift 2;;
    *) fail "unsupported argument: $1";;
  esac
done

[[ "$REVISION" =~ ^[0-9a-f]{40}$ ]] || fail "release revision must be a full commit SHA"
[[ "$PUBLIC_URL" =~ ^https://[^/]+/?$ ]] || fail "public URL must be an HTTPS origin"
[[ -n "$STATE_ROOT" && -d "$STATE_ROOT" && -w "$STATE_ROOT" ]] || fail "writable protected state root is required"
[[ -f "$CONTRACT" && -f "$BINDING" ]] || fail "release contract and runtime binding are required"
[[ -x "$DEPLOY_ADAPTER" ]] || fail "approved IZAKHONO runtime deploy adapter is unavailable"
[[ "$REGISTRY" =~ ^[A-Za-z0-9._:-]+(/[A-Za-z0-9._-]+)*$ ]] || fail "IZAKHONO OCI registry is missing or invalid"
for cmd in jq docker curl; do command -v "$cmd" >/dev/null 2>&1 || fail "$cmd is required"; done
docker buildx version >/dev/null 2>&1 || fail "Docker Buildx is required"

CONTRACT="$(readlink -f "$CONTRACT")"
BINDING="$(readlink -f "$BINDING")"
DEPLOY_ADAPTER="$(readlink -f "$DEPLOY_ADAPTER")"
ADAPTER_MODE="$(stat -c '%a' "$DEPLOY_ADAPTER")"
[[ "$ADAPTER_MODE" =~ ^[0-7]{3,4}$ ]] || fail "cannot verify deploy-adapter permissions"
(( (8#$ADAPTER_MODE & 0022) == 0 )) || fail "deploy adapter must not be group/world writable"

jq -e --arg url "$PUBLIC_URL" '
  .application == "nextradefinx" and
  .identity_type == "software-runtime" and .ownership == "izakhono-owned" and
  .production_claim == "NOT_YET_PUBLIC" and .public_url == $url
' "$CONTRACT" >/dev/null || fail "release contract is invalid or does not approve this public URL"

jq -e --arg url "$PUBLIC_URL" --arg registry "$REGISTRY" '
  .application == "nextradefinx" and .oci_registry == $registry and
  .schema == "izakhono.runtime-binding/v1" and .logical_node_id == "NODE01" and
  .identity_type == "software-runtime" and .ownership == "izakhono-owned" and
  .runtime_host_is_separate == true and
  (.runtime_host | type == "string" and length > 0) and
  .approved == true and .ingress_approved == true and .public_url == $url
' "$BINDING" >/dev/null || fail "runtime host or ingress binding is not approved for this URL"

RUNTIME_HOST="$(jq -r '.runtime_host' "$BINDING")"
IMAGE_TAG="$REGISTRY/nextradefinx:$REVISION"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
METADATA="$WORK/build-metadata.json"

pass "approved NODE01 software identity, execution binding and ingress binding verified"
docker buildx build --file Dockerfile --push --tag "$IMAGE_TAG" --metadata-file "$METADATA" .
DIGEST="$(jq -r '."containerimage.digest" // empty' "$METADATA")"
[[ "$DIGEST" =~ ^sha256:[0-9a-f]{64}$ ]] || fail "registry did not return an immutable image digest"
IMAGE="$REGISTRY/nextradefinx@$DIGEST"

"$DEPLOY_ADAPTER" deploy --image "$IMAGE" --logical-node NODE01 \
  --runtime-host "$RUNTIME_HOST" --container-port 3000 --network izakhono_private \
  --health-path /api/status --release "$REVISION"

# This probe is permitted only because the exact URL is bound by the approved ingress contract.
HEALTHY=false
for attempt in {1..12}; do
  if curl --fail --silent --show-error --max-time 5 "$PUBLIC_URL/api/status" >/dev/null 2>&1; then
    HEALTHY=true
    break
  fi
  sleep 5
done
[ "$HEALTHY" = true ] || fail "approved public health check failed; release remains unaccepted"

mkdir -p "$STATE_ROOT/evidence/nextradefinx"
jq -n --arg revision "$REVISION" --arg image "$IMAGE" --arg runtime_host "$RUNTIME_HOST" \
  --arg public_url "$PUBLIC_URL" --arg timestamp "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{schema:"izakhono.nextradefinx.handoff/v1",application:"nextradefinx",revision:$revision,image:$image,logical_node_id:"NODE01",identity_type:"software-runtime",runtime_host:$runtime_host,runtime_host_is_separate:true,public_url:$public_url,health:"PASS",acceptance:"PENDING",promotion:"PENDING",live:false,observed_at:$timestamp}' \
  > "$STATE_ROOT/evidence/nextradefinx/$REVISION-handoff.json"
chmod 600 "$STATE_ROOT/evidence/nextradefinx/$REVISION-handoff.json"
pass "deployment handoff completed; acceptance/promotion pending and LIVE=false"
