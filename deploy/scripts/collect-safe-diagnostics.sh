#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() { printf 'ERROR: %s\n' "$1" >&2; exit 1; }
OUTPUT_DIR=${1:-${DIAGNOSTICS_OUTPUT_DIR:-}}
[[ -n "$OUTPUT_DIR" ]] || fail 'diagnostics output directory must be explicitly specified'
[[ "$OUTPUT_DIR" == /* ]] || fail 'diagnostics output directory must be absolute'
case "$OUTPUT_DIR" in /|/etc|/var|/home) fail 'diagnostics output directory is too broad' ;; esac

if command -v git >/dev/null 2>&1 && git_root=$(git rev-parse --show-toplevel 2>/dev/null); then
  git_root=$(cd "$git_root" && pwd -P)
  [[ "$OUTPUT_DIR" != "$git_root" && "$OUTPUT_DIR" != "$git_root/"* ]] || fail 'diagnostics output directory must be outside the Git worktree'
fi
[[ ! -e "$OUTPUT_DIR" ]] || fail 'diagnostics output directory already exists; refusing to overwrite it'
mkdir -m 700 -- "$OUTPUT_DIR"
OUTPUT_DIR=$(cd "$OUTPUT_DIR" && pwd -P)

BACKEND_SERVICE_NAME=${BACKEND_SERVICE_NAME-enterprise-knowledge-workbench-backend.service}
POSTGRES_SERVICE_NAME=${POSTGRES_SERVICE_NAME-postgresql}
NGINX_SERVICE_NAME=${NGINX_SERVICE_NAME-nginx}
HEALTH_URL=${HEALTH_URL-http://127.0.0.1/health}
READINESS_URL=${READINESS_URL-http://127.0.0.1/health/ready}
UPLOAD_ROOT=${UPLOAD_ROOT-/var/lib/enterprise-knowledge-workbench/uploads}
BACKUP_ROOT=${BACKUP_ROOT-/var/backups/enterprise-knowledge-workbench}
APP_ROOT=${APP_ROOT-/opt/enterprise-knowledge-workbench}
CURL_CONNECT_TIMEOUT_SECONDS=${CURL_CONNECT_TIMEOUT_SECONDS-3}
CURL_MAX_TIME_SECONDS=${CURL_MAX_TIME_SECONDS-10}
summary="$OUTPUT_DIR/diagnostics-summary.txt"
manifest="$OUTPUT_DIR/diagnostics-manifest.txt"
checksums="$OUTPUT_DIR/diagnostics.sha256"

service_state() { if command -v systemctl >/dev/null 2>&1; then systemctl is-active "$1" 2>/dev/null || printf 'inactive-or-unavailable'; else printf 'systemctl-unavailable'; fi; }
service_enabled() { if command -v systemctl >/dev/null 2>&1; then systemctl is-enabled "$1" 2>/dev/null || printf 'not-enabled-or-unavailable'; else printf 'systemctl-unavailable'; fi; }
http_status() { if [[ -z "$1" ]]; then printf 'skipped'; elif command -v curl >/dev/null 2>&1; then curl --silent --output /dev/null --connect-timeout "$CURL_CONNECT_TIMEOUT_SECONDS" --max-time "$CURL_MAX_TIME_SECONDS" --write-out '%{http_code}' "$1" 2>/dev/null || printf 'request-failed'; else printf 'curl-unavailable'; fi; }
version_line() {
  if ! command -v "$1" >/dev/null 2>&1; then printf '%s-unavailable' "$1"; return; fi
  case "$1" in
    nginx) nginx -v 2>&1 | sed -n '1p' ;;
    node) node --version 2>&1 | sed -n '1p' ;;
    *) "$1" --version 2>&1 | sed -n '1p' ;;
  esac
}

{
  printf 'collected_at_utc=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  printf 'hostname=%s\n' "$(hostname -s 2>/dev/null || printf unknown)"
  printf 'uname=%s\n' "$(uname -a)"
  if [[ -r /etc/os-release ]]; then . /etc/os-release; printf 'os=%s\n' "${PRETTY_NAME:-unknown}"; else printf 'os=unavailable\n'; fi
  printf 'uptime=%s\n' "$(uptime 2>/dev/null || printf unavailable)"
  if command -v free >/dev/null 2>&1; then printf 'memory_summary_begin\n'; free -h; printf 'memory_summary_end\n'; else printf 'memory_summary=unavailable\n'; fi
  printf 'disk_summary_begin\n'; df -hP 2>/dev/null || printf 'unavailable\n'; printf 'disk_summary_end\n'
  printf 'backend_service_active=%s\n' "$(service_state "$BACKEND_SERVICE_NAME")"
  printf 'backend_service_enabled=%s\n' "$(service_enabled "$BACKEND_SERVICE_NAME")"
  printf 'postgres_service_active=%s\n' "$(service_state "$POSTGRES_SERVICE_NAME")"
  printf 'nginx_service_active=%s\n' "$(service_state "$NGINX_SERVICE_NAME")"
  printf 'health_http_status=%s\n' "$(http_status "$HEALTH_URL")"
  printf 'readiness_http_status=%s\n' "$(http_status "$READINESS_URL")"
  printf 'postgres_version=%s\n' "$(version_line psql)"
  printf 'nginx_version=%s\n' "$(version_line nginx)"
  printf 'node_version=%s\n' "$(version_line node)"
  release_path=$(readlink -f "$APP_ROOT/current" 2>/dev/null || printf unavailable)
  printf 'current_release=%s\n' "$release_path"
  if [[ "$release_path" != unavailable ]] && command -v git >/dev/null 2>&1; then release_sha=$(git -C "$release_path" rev-parse --short HEAD 2>/dev/null || printf unavailable); else release_sha=unavailable; fi
  printf 'release_git_sha=%s\n' "$release_sha"
  if [[ -d "$UPLOAD_ROOT" && -r "$UPLOAD_ROOT" ]]; then
    printf 'upload_root_exists=yes\n'
    printf 'upload_file_count=%s\n' "$(find "$UPLOAD_ROOT" -type f -print | wc -l | tr -d ' ')"
    printf 'upload_total_bytes=%s\n' "$(du -sk "$UPLOAD_ROOT" | awk '{print $1 * 1024}')"
  else
    printf 'upload_root_exists=no\n'
    printf 'upload_file_count=unavailable\n'
    printf 'upload_total_bytes=unavailable\n'
  fi
  latest_manifest=$(find "$BACKUP_ROOT" -type f -name '*.manifest' -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -n 1 | cut -d' ' -f2- || true)
  if [[ -n "$latest_manifest" ]]; then
    latest_dir=$(dirname "$latest_manifest")
    printf 'latest_backup_time_utc=%s\n' "$(date -u -r "$latest_manifest" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || printf unavailable)"
    printf 'latest_backup_total_bytes=%s\n' "$(du -sk "$latest_dir" | awk '{print $1 * 1024}')"
    printf 'latest_backup_manifest=yes\n'
    if find "$latest_dir" -maxdepth 1 -type f -name '*.sha256' -print -quit | grep -q .; then printf 'latest_backup_sha256=yes\n'; else printf 'latest_backup_sha256=no\n'; fi
  else
    printf 'latest_backup_time_utc=unavailable\n'
    printf 'latest_backup_total_bytes=unavailable\n'
    printf 'latest_backup_manifest=no\n'
    printf 'latest_backup_sha256=no\n'
  fi
} > "$summary"

{
  printf 'files=diagnostics-summary.txt,diagnostics-manifest.txt,diagnostics.sha256\n'
  printf 'includes=host,os,uptime,memory,disk,service-status,http-status,tool-versions,release,upload-count-and-size,backup-summary\n'
  printf 'excludes=environment-files,credentials,database-content,upload-names-and-content,raw-journal,nginx-logs,keys,cookies,authorization-headers\n'
  printf 'raw_logs_collected=no\n'
  printf 'automatic_upload=no\n'
} > "$manifest"

if command -v sha256sum >/dev/null 2>&1; then (cd "$OUTPUT_DIR" && sha256sum diagnostics-summary.txt diagnostics-manifest.txt > diagnostics.sha256); else (cd "$OUTPUT_DIR" && shasum -a 256 diagnostics-summary.txt diagnostics-manifest.txt > diagnostics.sha256); fi
chmod 600 "$summary" "$manifest" "$checksums"
printf 'Safe diagnostics collected: %s\n' "$OUTPUT_DIR"
