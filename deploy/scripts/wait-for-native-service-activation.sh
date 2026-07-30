#!/usr/bin/env bash
set -euo pipefail

export PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
SERVICE=${SERVICE:-enterprise-knowledge-workbench-backend.service}
SYSTEMCTL_BIN=${SYSTEMCTL_BIN:-systemctl}
CURL_BIN=${CURL_BIN:-curl}
SLEEP_BIN=${SLEEP_BIN:-sleep}
HEALTH_URL=${HEALTH_URL:-http://127.0.0.1:3000/health}
READINESS_URL=${READINESS_URL:-http://127.0.0.1:3000/health/ready}
ACTIVATION_TIMEOUT_SECONDS=${ACTIVATION_TIMEOUT_SECONDS:-60}
ACTIVATION_POLL_INTERVAL_SECONDS=${ACTIVATION_POLL_INTERVAL_SECONDS:-2}
CURL_CONNECT_TIMEOUT_SECONDS=${CURL_CONNECT_TIMEOUT_SECONDS:-2}
CURL_MAX_TIME_SECONDS=${CURL_MAX_TIME_SECONDS:-5}

fail() { printf 'activation wait failed: %s\n' "$1" >&2; exit 1; }
validate_positive_integer() {
  local name=$1 value=$2 maximum=$3
  [[ "$value" =~ ^[1-9][0-9]*$ ]] || fail "$name must be a positive integer"
  (( value <= maximum )) || fail "$name exceeds the supported maximum of $maximum"
}
validate_config() {
  validate_positive_integer ACTIVATION_TIMEOUT_SECONDS "$ACTIVATION_TIMEOUT_SECONDS" 3600
  validate_positive_integer ACTIVATION_POLL_INTERVAL_SECONDS "$ACTIVATION_POLL_INTERVAL_SECONDS" 60
  validate_positive_integer CURL_CONNECT_TIMEOUT_SECONDS "$CURL_CONNECT_TIMEOUT_SECONDS" 60
  validate_positive_integer CURL_MAX_TIME_SECONDS "$CURL_MAX_TIME_SECONDS" 300
}
usage() {
  printf '%s\n' \
    'usage: wait-for-native-service-activation.sh [--check-config] [service-name]' \
    'Waits for systemd active state plus successful /health and /health/ready responses.' \
    'Configuration: ACTIVATION_TIMEOUT_SECONDS, ACTIVATION_POLL_INTERVAL_SECONDS,' \
    'CURL_CONNECT_TIMEOUT_SECONDS, CURL_MAX_TIME_SECONDS, HEALTH_URL and READINESS_URL.'
}

case "${1:-}" in
  --help|-h) usage; exit 0 ;;
  --check-config)
    [[ "$#" -eq 1 ]] || fail '--check-config does not accept a service name'
    validate_config
    printf 'ACTIVATION_WAIT_CONFIG=PASS\n'
    exit 0
    ;;
  '') ;;
  *)
    [[ "$#" -eq 1 ]] || fail 'only one service name is allowed'
    SERVICE=$1
    ;;
esac

validate_config
deadline=$((SECONDS + ACTIVATION_TIMEOUT_SECONDS))
attempt=0
while :; do
  attempt=$((attempt + 1))
  service_state=starting
  health_state=pending
  readiness_state=pending

  if "$SYSTEMCTL_BIN" is-active --quiet "$SERVICE" >/dev/null 2>&1; then
    service_state=active
    if "$CURL_BIN" --fail --silent --output /dev/null \
      --connect-timeout "$CURL_CONNECT_TIMEOUT_SECONDS" --max-time "$CURL_MAX_TIME_SECONDS" \
      "$HEALTH_URL" 2>/dev/null; then
      health_state=pass
    fi
    if "$CURL_BIN" --fail --silent --output /dev/null \
      --connect-timeout "$CURL_CONNECT_TIMEOUT_SECONDS" --max-time "$CURL_MAX_TIME_SECONDS" \
      "$READINESS_URL" 2>/dev/null; then
      readiness_state=pass
    fi
  fi

  printf 'ACTIVATION_WAIT_ATTEMPT=%s\n' "$attempt"
  printf 'ACTIVATION_SERVICE_STATE=%s\n' "$service_state"
  printf 'ACTIVATION_HEALTH=%s\n' "$health_state"
  printf 'ACTIVATION_READINESS=%s\n' "$readiness_state"

  if [[ "$service_state" == active && "$health_state" == pass && "$readiness_state" == pass ]]; then
    printf 'ACTIVATION_HEALTH_CHECK=PASS\n'
    printf 'ACTIVATION_READINESS_CHECK=PASS\n'
    printf 'ACTIVATION_VERIFICATION=PASS\n'
    exit 0
  fi
  if (( SECONDS >= deadline )); then
    printf 'ACTIVATION_VERIFICATION=TIMEOUT\n' >&2
    exit 1
  fi

  remaining=$((deadline - SECONDS))
  sleep_seconds=$ACTIVATION_POLL_INTERVAL_SECONDS
  if (( sleep_seconds > remaining )); then sleep_seconds=$remaining; fi
  "$SLEEP_BIN" "$sleep_seconds"
done
