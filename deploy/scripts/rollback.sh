#!/usr/bin/env bash
set -euo pipefail

export PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
APP_ROOT=${APP_ROOT:-/opt/enterprise-knowledge-workbench}
SERVICE=${SERVICE:-enterprise-knowledge-workbench-backend.service}
SYSTEMCTL_BIN=${SYSTEMCTL_BIN:-systemctl}
CURL_BIN=${CURL_BIN:-curl}
NODE_BIN=${NODE_BIN:-node}
RUNUSER_BIN=${RUNUSER_BIN:-/usr/sbin/runuser}
SERVICE_USER=${SERVICE_USER:-knowledge-workbench}
NGINX_USER=${NGINX_USER:-www-data}
ACTIVATION_TIMEOUT_SECONDS=${ACTIVATION_TIMEOUT_SECONDS:-60}
ACTIVATION_POLL_INTERVAL_SECONDS=${ACTIVATION_POLL_INTERVAL_SECONDS:-2}
CURL_CONNECT_TIMEOUT_SECONDS=${CURL_CONNECT_TIMEOUT_SECONDS:-2}
CURL_MAX_TIME_SECONDS=${CURL_MAX_TIME_SECONDS:-5}
RELEASE_ID=${1:-}

fail() { printf 'rollback failed: %s\n' "$1" >&2; exit 1; }
[[ -n "$RELEASE_ID" ]] || fail 'usage: rollback.sh <existing-release-id>'
[[ "$RELEASE_ID" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ && "$RELEASE_ID" != *..* ]] || fail 'release-id contains unsafe characters'
[[ "$RELEASE_ID" != current && "$RELEASE_ID" != releases ]] || fail 'reserved release-id is not allowed'
RELEASES_ROOT="$APP_ROOT/releases"
CURRENT_LINK="$APP_ROOT/current"
[[ -d "$RELEASES_ROOT" ]] || fail 'releases root does not exist'
[[ -L "$CURRENT_LINK" ]] || fail 'current must be a symbolic link'
releases_real=$(cd "$RELEASES_ROOT" && pwd -P)
TARGET="$RELEASES_ROOT/$RELEASE_ID"
[[ -d "$TARGET" ]] || fail 'target release does not exist'
[[ ! -L "$TARGET" ]] || fail 'target release must not be a symbolic link'
target_real=$(cd "$TARGET" && pwd -P)
[[ "$target_real" == "$releases_real/"* && "$target_real" != "$releases_real" ]] || fail 'target release is outside releases root'
previous_release=$(readlink -f "$CURRENT_LINK") || fail 'cannot resolve current release'
[[ "$previous_release" == "$releases_real/"* && -d "$previous_release" ]] || fail 'current release is outside releases root'
[[ "$target_real" != "$previous_release" ]] || fail 'target release is already current'

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
WAIT_ACTIVATION_SCRIPT="$SCRIPT_DIR/wait-for-native-service-activation.sh"
[[ -x "$WAIT_ACTIVATION_SCRIPT" ]] || fail 'service activation wait script is missing or not executable'
wait_for_service_activation() {
  ACTIVATION_TIMEOUT_SECONDS="$ACTIVATION_TIMEOUT_SECONDS" \
  ACTIVATION_POLL_INTERVAL_SECONDS="$ACTIVATION_POLL_INTERVAL_SECONDS" \
  CURL_CONNECT_TIMEOUT_SECONDS="$CURL_CONNECT_TIMEOUT_SECONDS" \
  CURL_MAX_TIME_SECONDS="$CURL_MAX_TIME_SECONDS" \
  SYSTEMCTL_BIN="$SYSTEMCTL_BIN" CURL_BIN="$CURL_BIN" \
    "$WAIT_ACTIVATION_SCRIPT" "$SERVICE"
}
ACTIVATION_TIMEOUT_SECONDS="$ACTIVATION_TIMEOUT_SECONDS" \
ACTIVATION_POLL_INTERVAL_SECONDS="$ACTIVATION_POLL_INTERVAL_SECONDS" \
CURL_CONNECT_TIMEOUT_SECONDS="$CURL_CONNECT_TIMEOUT_SECONDS" \
CURL_MAX_TIME_SECONDS="$CURL_MAX_TIME_SECONDS" \
  "$WAIT_ACTIVATION_SCRIPT" --check-config
trusted_required_list="$SCRIPT_DIR/../RELEASE_REQUIRED_FILES.txt"
target_required_list="$target_real/deploy/RELEASE_REQUIRED_FILES.txt"
trusted_pnpm_policy="$SCRIPT_DIR/../../backend/pnpm-workspace.yaml"
target_pnpm_policy="$target_real/backend/pnpm-workspace.yaml"
[[ -f "$trusted_required_list" ]] || fail 'trusted required-files list is missing'
if [[ -f "$target_required_list" ]]; then
  cmp -s "$trusted_required_list" "$target_required_list" || fail 'target required-files list does not match the trusted release policy'
  [[ -f "$trusted_pnpm_policy" && -f "$target_pnpm_policy" ]] || fail 'target pnpm build policy is missing'
  cmp -s "$trusted_pnpm_policy" "$target_pnpm_policy" || fail 'target pnpm build policy does not match the trusted policy'
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" || "$line" == \#* ]] && continue
    kind=${line%%:*}; value=${line#*:}
    case "$kind" in
      file) [[ -f "$target_real/$value" ]] || fail "target required file is missing: $value" ;;
      dir) [[ -d "$target_real/$value" ]] || fail "target required directory is missing: $value" ;;
      glob) compgen -G "$target_real/$value" >/dev/null || fail "target required glob is missing: $value" ;;
      *) fail "unsupported required-files entry: $line" ;;
    esac
  done < "$trusted_required_list"
  printf 'ROLLBACK_TARGET_POLICY=MODERN\n'
else
  LEGACY_VERIFY_SCRIPT="$SCRIPT_DIR/verify-native-legacy-release.sh"
  [[ -x "$LEGACY_VERIFY_SCRIPT" ]] || fail 'trusted legacy release verifier is missing or not executable'
  ALLOW_LEGACY_ROLLBACK="${ALLOW_LEGACY_ROLLBACK:-0}" \
    "$LEGACY_VERIFY_SCRIPT" "$releases_real" "$target_real" "$RELEASE_ID"
  command -v "$RUNUSER_BIN" >/dev/null 2>&1 || fail 'runuser is required for legacy target identity checks'
  "$RUNUSER_BIN" -u "$SERVICE_USER" -- test -x "$target_real/backend" || fail 'service user cannot enter the legacy backend directory'
  "$RUNUSER_BIN" -u "$SERVICE_USER" -- test -r "$target_real/backend/dist/src/main.js" || fail 'service user cannot read the legacy backend entry'
  "$RUNUSER_BIN" -u "$SERVICE_USER" -- test -r "$target_real/backend/dist/src/config/config-check.js" || fail 'service user cannot read the legacy config check entry'
  "$RUNUSER_BIN" -u "$SERVICE_USER" -- test -x "$target_real/backend/node_modules" || fail 'service user cannot enter legacy node_modules'
  "$RUNUSER_BIN" -u "$SERVICE_USER" -- sh -c 'cd "$1/backend" && node -e "require.resolve(\"@nestjs/core\"); require.resolve(\"@prisma/client\")"' sh "$target_real" || fail 'legacy runtime dependency resolution failed'
  "$RUNUSER_BIN" -u "$NGINX_USER" -- test -x "$target_real/dist" || fail 'Nginx user cannot enter legacy frontend dist'
  "$RUNUSER_BIN" -u "$NGINX_USER" -- test -r "$target_real/dist/index.html" || fail 'Nginx user cannot read legacy frontend index'
  printf 'LEGACY_RELEASE_IDENTITY_ACCESS_CHECK=PASS\n'
  printf 'ROLLBACK_TARGET_POLICY=LEGACY_EXPLICIT\n'
fi

atomic_switch() {
  local destination=$1 temporary_link="$APP_ROOT/.current-rollback-$$-${RANDOM}"
  if [[ -e "$temporary_link" || -L "$temporary_link" ]]; then
    printf 'rollback failed: temporary rollback link already exists\n' >&2
    return 1
  fi
  ln -s "$destination" "$temporary_link" || return 1
  if ! ATOMIC_SOURCE="$temporary_link" ATOMIC_DEST="$CURRENT_LINK" "$NODE_BIN" -e "require('fs').renameSync(process.env.ATOMIC_SOURCE, process.env.ATOMIC_DEST)"; then
    find "$temporary_link" -delete 2>/dev/null || true
    return 1
  fi
}
post_rollback_checks() {
  "$SYSTEMCTL_BIN" restart "$SERVICE" \
    && wait_for_service_activation
}
recover_pre_rollback_release() {
  if ! atomic_switch "$previous_release"; then
    printf 'PREVIOUS_RELEASE_RECOVERY=FAILED\n' >&2
    return 1
  fi
  if ! "$SYSTEMCTL_BIN" restart "$SERVICE" || ! wait_for_service_activation; then
    printf 'PREVIOUS_RELEASE_RECOVERY=FAILED\n' >&2
    return 1
  fi
  printf 'PREVIOUS_RELEASE_RECOVERY=PASS\n'
}

printf 'Warning: application code rollback does not reverse database migrations.\n'
printf 'Incompatible migrations require an independently reviewed plan; Prisma reset is forbidden.\n'
printf 'Rollback from %s to %s.\n' "$(basename "$previous_release")" "$RELEASE_ID"
atomic_switch "$target_real"
if ! post_rollback_checks; then
  printf 'Rollback verification failed; restoring pre-rollback release.\n' >&2
  if recover_pre_rollback_release; then
    fail 'rollback target failed activation verification; original release recovered'
  fi
  fail 'rollback target failed activation verification and original release recovery failed'
fi
printf 'Rolled back application code to %s. Database state was not changed.\n' "$RELEASE_ID"
