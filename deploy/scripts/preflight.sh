#!/usr/bin/env bash
set -euo pipefail

export PATH=/usr/local/bin:/usr/bin:/bin

APP_ROOT=/opt/enterprise-knowledge-workbench
ENV_FILE=/etc/enterprise-knowledge-workbench/backend.env
FRONTEND_ENV_FILE=/etc/enterprise-knowledge-workbench/frontend.env
UPLOAD_ROOT=/var/lib/enterprise-knowledge-workbench/uploads
RUN_USER=knowledge-workbench

fail() { printf 'preflight failed: %s\n' "$1" >&2; exit 1; }
command -v node >/dev/null || fail 'node is not installed'
command -v pnpm >/dev/null || fail 'pnpm is not installed'
command -v curl >/dev/null || fail 'curl is not installed'
id "$RUN_USER" >/dev/null 2>&1 || fail "runtime user $RUN_USER does not exist"
[[ -d "$APP_ROOT/releases" ]] || fail "$APP_ROOT/releases does not exist"
[[ -d "$UPLOAD_ROOT" ]] || fail "$UPLOAD_ROOT does not exist"
[[ -r "$ENV_FILE" ]] || fail "$ENV_FILE is not readable by the deployment operator"
[[ -r "$FRONTEND_ENV_FILE" ]] || fail "$FRONTEND_ENV_FILE is not readable by the deployment operator"
[[ "$UPLOAD_ROOT" != / && "$UPLOAD_ROOT" != /tmp ]] || fail 'unsafe upload root'

printf 'Preflight passed (read-only). node=%s pnpm=%s\n' "$(node --version)" "$(pnpm --version)"
printf 'Resolved node=%s pnpm=%s with controlled PATH=%s\n' "$(command -v node)" "$(command -v pnpm)" "$PATH"
printf 'Checked application directories, runtime user, environment readability, and required commands.\n'
