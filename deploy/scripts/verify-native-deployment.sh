#!/usr/bin/env bash
set -euo pipefail

APP_URL=${APP_URL:-http://127.0.0.1}
BACKEND_URL=${BACKEND_URL:-http://127.0.0.1:3000}
DEV_USERNAME=${DEV_USERNAME:-dev-system-admin}
APP_ROOT=${APP_ROOT:-/opt/enterprise-knowledge-workbench}
UPLOAD_ROOT=${UPLOAD_ROOT:-/var/lib/enterprise-knowledge-workbench/uploads}

pass() { printf 'PASS: %s\n' "$1"; }
fail() { printf 'FAIL: %s\n' "$1" >&2; exit 1; }

require_command() {
  command -v "$1" >/dev/null 2>&1 || fail "required command is unavailable: $1"
  pass "command available: $1"
}

require_active_service() {
  systemctl is-active --quiet "$1" || fail "service is not active: $1"
  pass "service active: $1"
}

require_http_success() {
  local label=$1
  local url=$2
  shift 2
  curl --fail --silent --show-error --max-time 15 --output /dev/null "$@" "$url" \
    || fail "$label request failed"
  pass "$label request succeeded"
}

for command_name in curl systemctl readlink test; do
  require_command "$command_name"
done

require_active_service enterprise-knowledge-workbench-backend.service
require_active_service nginx
require_active_service postgresql

systemctl is-enabled --quiet enterprise-knowledge-workbench-backend.service \
  || fail 'backend service is not enabled'
pass 'backend service enabled'

current_path=$APP_ROOT/current
[[ -L "$current_path" ]] || fail "current is not a symbolic link: $current_path"
current_target=$(readlink -f -- "$current_path") || fail 'cannot resolve current symbolic link'
app_root_target=$(readlink -f -- "$APP_ROOT") || fail 'cannot resolve application root'
release_root=$app_root_target/releases
[[ -d "$current_target" ]] || fail "current target is not a directory: $current_target"
[[ "$current_target" == "$release_root/"* ]] || fail 'current target is outside the release root'
pass "current release: $current_target"

for required_file in \
  "$current_path/dist/index.html" \
  "$current_path/backend/dist/src/main.js" \
  "$current_path/backend/dist/src/config/config-check.js"; do
  [[ -f "$required_file" ]] || fail "required release artifact is missing: $required_file"
  pass "release artifact exists: $required_file"
done

[[ -d "$UPLOAD_ROOT" ]] || fail "upload root does not exist: $UPLOAD_ROOT"
upload_target=$(readlink -f -- "$UPLOAD_ROOT") || fail 'cannot resolve upload root'
[[ "$upload_target" != / && "$upload_target" != /home && "$upload_target" != /root ]] \
  || fail 'upload root is a dangerous broad directory'
if [[ -n "${HOME:-}" ]]; then
  home_target=$(readlink -f -- "$HOME") || fail 'cannot resolve current user home'
  [[ "$upload_target" != "$home_target" ]] || fail 'upload root must not be the current user home root'
fi
[[ ! "$upload_target" =~ ^/home/[^/]+$ ]] || fail 'upload root must not be a user home root'
[[ "$upload_target" != "$release_root" && "$upload_target" != "$release_root/"* ]] \
  || fail 'upload root must remain outside release directories'
pass "upload root is separate and safe: $upload_target"

[[ "$DEV_USERNAME" =~ ^[A-Za-z0-9_.-]+$ ]] || fail 'DEV_USERNAME has an invalid format'
app_base=${APP_URL%/}
backend_base=${BACKEND_URL%/}

require_http_success 'frontend home' "$app_base/"
require_http_success 'Nginx health' "$app_base/health"
require_http_success 'Nginx readiness' "$app_base/health/ready"
require_http_success 'backend health' "$backend_base/health"
require_http_success 'backend readiness' "$backend_base/health/ready"
require_http_success 'authenticated auth/me' "$app_base/api/v1/auth/me" -H "x-dev-user: $DEV_USERNAME"

printf 'Native deployment verification passed\n'
