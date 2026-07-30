#!/usr/bin/env bash
set -euo pipefail

BACKEND_SERVICE_NAME=${BACKEND_SERVICE_NAME-enterprise-knowledge-workbench-backend.service}
POSTGRES_SERVICE_NAME=${POSTGRES_SERVICE_NAME-postgresql}
NGINX_SERVICE_NAME=${NGINX_SERVICE_NAME-nginx}
HEALTH_URL=${HEALTH_URL-http://127.0.0.1/health}
READINESS_URL=${READINESS_URL-http://127.0.0.1/health/ready}
UPLOAD_ROOT=${UPLOAD_ROOT-/var/lib/enterprise-knowledge-workbench/uploads}
BACKUP_ROOT=${BACKUP_ROOT-/var/backups/enterprise-knowledge-workbench}
DISK_USAGE_WARNING_PERCENT=${DISK_USAGE_WARNING_PERCENT-80}
DISK_USAGE_CRITICAL_PERCENT=${DISK_USAGE_CRITICAL_PERCENT-90}
BACKUP_MAX_AGE_HOURS=${BACKUP_MAX_AGE_HOURS-26}
CURL_CONNECT_TIMEOUT_SECONDS=${CURL_CONNECT_TIMEOUT_SECONDS-3}
CURL_MAX_TIME_SECONDS=${CURL_MAX_TIME_SECONDS-10}

overall=0
ok() { printf 'OK: %s\n' "$1"; }
skipped() { printf 'SKIPPED: %s\n' "$1"; }
warning() { printf 'WARNING: %s\n' "$1"; if [[ "$overall" -lt 1 ]]; then overall=1; fi; }
critical() { printf 'CRITICAL: %s\n' "$1"; overall=2; }

valid_positive_int() { [[ "$1" =~ ^[1-9][0-9]*$ ]]; }
if ! valid_positive_int "$DISK_USAGE_WARNING_PERCENT" || ! valid_positive_int "$DISK_USAGE_CRITICAL_PERCENT" \
  || [[ "$DISK_USAGE_WARNING_PERCENT" -ge "$DISK_USAGE_CRITICAL_PERCENT" || "$DISK_USAGE_CRITICAL_PERCENT" -gt 100 ]]; then
  printf 'CRITICAL: disk thresholds must be positive integers with warning < critical <= 100\n'
  exit 2
fi
for value in "$BACKUP_MAX_AGE_HOURS" "$CURL_CONNECT_TIMEOUT_SECONDS" "$CURL_MAX_TIME_SECONDS"; do
  if ! valid_positive_int "$value"; then printf 'CRITICAL: age and timeout settings must be positive integers\n'; exit 2; fi
done

check_service() {
  local label=$1 service=$2
  if [[ -z "$service" ]]; then skipped "$label service check is not configured"; return; fi
  if ! command -v systemctl >/dev/null 2>&1; then critical "$label service check requires systemctl"; return; fi
  if systemctl is-active --quiet "$service"; then ok "$label service is active"; else critical "$label service is not active"; fi
}

check_url() {
  local label=$1 url=$2
  if [[ -z "$url" ]]; then skipped "$label endpoint is not configured"; return; fi
  if ! command -v curl >/dev/null 2>&1; then critical "$label endpoint check requires curl"; return; fi
  if curl --fail --silent --show-error --output /dev/null --connect-timeout "$CURL_CONNECT_TIMEOUT_SECONDS" --max-time "$CURL_MAX_TIME_SECONDS" "$url"; then
    ok "$label endpoint returned success"
  else
    critical "$label endpoint request failed"
  fi
}

check_service 'backend' "$BACKEND_SERVICE_NAME"
check_service 'PostgreSQL' "$POSTGRES_SERVICE_NAME"
check_service 'Nginx' "$NGINX_SERVICE_NAME"
check_url 'health' "$HEALTH_URL"
check_url 'readiness' "$READINESS_URL"

if [[ -z "$UPLOAD_ROOT" ]]; then
  skipped 'upload root check is not configured'
elif [[ ! -d "$UPLOAD_ROOT" || ! -r "$UPLOAD_ROOT" || ! -x "$UPLOAD_ROOT" ]]; then
  critical 'upload root is missing or inaccessible'
else
  ok 'upload root exists and is accessible'
  disk_usage=$(df -P "$UPLOAD_ROOT" 2>/dev/null | awk 'NR == 2 {gsub(/%/, "", $5); print $5}')
  if [[ ! "$disk_usage" =~ ^[0-9]+$ ]]; then
    critical 'upload disk usage could not be determined'
  elif [[ "$disk_usage" -ge "$DISK_USAGE_CRITICAL_PERCENT" ]]; then
    critical "upload disk usage is ${disk_usage}%"
  elif [[ "$disk_usage" -ge "$DISK_USAGE_WARNING_PERCENT" ]]; then
    warning "upload disk usage is ${disk_usage}%"
  else
    ok "upload disk usage is ${disk_usage}%"
  fi
fi

if [[ -z "$BACKUP_ROOT" ]]; then
  skipped 'backup checks are not configured'
elif [[ ! -d "$BACKUP_ROOT" || ! -r "$BACKUP_ROOT" || ! -x "$BACKUP_ROOT" ]]; then
  critical 'backup root is missing or inaccessible'
else
  backup_mode=$(stat -c '%a' "$BACKUP_ROOT" 2>/dev/null || stat -f '%Lp' "$BACKUP_ROOT" 2>/dev/null || true)
  if [[ "$backup_mode" =~ ^[0-7]+$ && $((10#$backup_mode % 100)) -eq 0 ]]; then ok 'backup root permissions are restricted'; else warning 'backup root permissions require administrator review'; fi
  latest_manifest=$(find "$BACKUP_ROOT" -type f -name '*.manifest' -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -n 1 | cut -d' ' -f2- || true)
  if [[ -z "$latest_manifest" || ! -f "$latest_manifest" ]]; then
    critical 'no completed backup manifest was found'
  else
    latest_dir=$(dirname "$latest_manifest")
    ok 'latest backup directory and manifest exist'
    manifest_epoch=$(stat -c '%Y' "$latest_manifest" 2>/dev/null || stat -f '%m' "$latest_manifest")
    now_epoch=$(date +%s)
    age_hours=$(( (now_epoch - manifest_epoch) / 3600 ))
    if [[ "$age_hours" -gt "$BACKUP_MAX_AGE_HOURS" ]]; then warning "latest backup is ${age_hours} hours old"; else ok "latest backup is ${age_hours} hours old"; fi
    checksum_file=$(find "$latest_dir" -maxdepth 1 -type f -name '*.sha256' -print -quit)
    if [[ -n "$checksum_file" && -f "$checksum_file" ]]; then ok 'latest backup SHA-256 file exists'; else critical 'latest backup SHA-256 file is missing'; fi
  fi
fi

case "$overall" in
  0) printf 'SUMMARY: OK\n' ;;
  1) printf 'SUMMARY: WARNING\n' ;;
  2) printf 'SUMMARY: CRITICAL\n' ;;
esac
exit "$overall"
