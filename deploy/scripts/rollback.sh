#!/usr/bin/env bash
set -euo pipefail

APP_ROOT=/opt/enterprise-knowledge-workbench
SERVICE=enterprise-knowledge-workbench-backend.service
RELEASE_ID=${1:-}

fail() { printf 'rollback failed: %s\n' "$1" >&2; exit 1; }
[[ "$RELEASE_ID" =~ ^[A-Za-z0-9._-]+$ ]] || fail 'usage: rollback.sh <existing-release-id>'
TARGET=$APP_ROOT/releases/$RELEASE_ID
[[ -d "$TARGET" && -f "$TARGET/backend/dist/src/main.js" && -f "$TARGET/dist/index.html" ]] || fail 'target is not a complete built release'

printf 'Warning: this changes code only; it does not reverse database migrations.\n'
printf 'If the current migration is incompatible with this release, stop and use an independently reviewed database recovery plan.\n'
ln -sfn "$TARGET" "$APP_ROOT/current"
systemctl restart "$SERVICE"
systemctl is-active --quiet "$SERVICE"
curl --fail --silent --show-error --retry 10 --retry-delay 2 http://127.0.0.1:3000/health/ready >/dev/null
nginx -t
printf 'Rolled back application code to %s.\n' "$RELEASE_ID"
