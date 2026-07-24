#!/usr/bin/env bash
set -euo pipefail

export PATH=/usr/local/bin:/usr/bin:/bin

APP_ROOT=/opt/enterprise-knowledge-workbench
ENV_FILE=/etc/enterprise-knowledge-workbench/backend.env
FRONTEND_ENV_FILE=/etc/enterprise-knowledge-workbench/frontend.env
SERVICE=enterprise-knowledge-workbench-backend.service
SOURCE_DIR=${1:-}
RELEASE_ID=${2:-}

fail() { printf 'release failed: %s\n' "$1" >&2; exit 1; }
[[ -n "$SOURCE_DIR" && -d "$SOURCE_DIR" ]] || fail 'usage: release.sh <prepared-source-directory> <release-id>'
[[ "$RELEASE_ID" =~ ^[A-Za-z0-9._-]+$ ]] || fail 'release-id may contain only letters, numbers, dot, underscore, and hyphen'
[[ "${DB_BACKUP_CONFIRMED:-}" == yes ]] || fail 'set DB_BACKUP_CONFIRMED=yes only after verifying a current database backup'
[[ -r "$ENV_FILE" ]] || fail "cannot read $ENV_FILE"
[[ -r "$FRONTEND_ENV_FILE" ]] || fail "cannot read $FRONTEND_ENV_FILE"
TARGET=$APP_ROOT/releases/$RELEASE_ID
[[ ! -e "$TARGET" ]] || fail "release already exists: $TARGET"

mkdir "$TARGET"
cp -a "$SOURCE_DIR/." "$TARGET/"

(
  set -a
  source "$FRONTEND_ENV_FILE"
  set +a
  cd "$TARGET"
  pnpm install --frozen-lockfile
  pnpm test
  pnpm run build
  [[ -f "$TARGET/dist/index.html" ]] || fail "frontend build artifact is missing: $TARGET/dist/index.html"
)
(
  set -a
  # Environment file is deployment-administrator controlled and must contain shell-compatible KEY=value lines.
  source "$ENV_FILE"
  set +a
  cd "$TARGET/backend"
  pnpm install --frozen-lockfile
  pnpm db:generate
  pnpm config:check
  pnpm test --runInBand
  pnpm build
  [[ -f dist/src/main.js ]] || fail 'backend build artifact is missing: backend/dist/src/main.js'
  [[ -f dist/src/config/config-check.js ]] || fail 'backend config-check artifact is missing: backend/dist/src/config/config-check.js'
  pnpm prisma migrate deploy
)

ln -sfn "$TARGET" "$APP_ROOT/current"
systemctl restart "$SERVICE"
systemctl is-active --quiet "$SERVICE"
curl --fail --silent --show-error --retry 10 --retry-delay 2 http://127.0.0.1:3000/health/ready >/dev/null
nginx -t
curl --fail --silent --show-error http://127.0.0.1/ >/dev/null
curl --fail --silent --show-error http://127.0.0.1/health >/dev/null
printf 'Release %s activated successfully.\n' "$RELEASE_ID"
