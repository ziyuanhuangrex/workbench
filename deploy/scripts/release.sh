#!/usr/bin/env bash
set -euo pipefail

export PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
APP_ROOT=${APP_ROOT:-/opt/enterprise-knowledge-workbench}
ENV_FILE=${ENV_FILE:-/etc/enterprise-knowledge-workbench/backend.env}
FRONTEND_ENV_FILE=${FRONTEND_ENV_FILE:-/etc/enterprise-knowledge-workbench/frontend.env}
SERVICE=${SERVICE:-enterprise-knowledge-workbench-backend.service}
SYSTEMCTL_BIN=${SYSTEMCTL_BIN:-systemctl}
CURL_BIN=${CURL_BIN:-curl}
NGINX_BIN=${NGINX_BIN:-nginx}
PNPM_BIN=${PNPM_BIN:-pnpm}
NODE_BIN=${NODE_BIN:-node}
RUNUSER_BIN=${RUNUSER_BIN:-runuser}
RELEASE_OWNER=${RELEASE_OWNER:-root}
SERVICE_USER=${SERVICE_USER:-knowledge-workbench}
SERVICE_GROUP=${SERVICE_GROUP:-knowledge-workbench}
NGINX_USER=${NGINX_USER:-www-data}
ACTIVATION_TIMEOUT_SECONDS=${ACTIVATION_TIMEOUT_SECONDS:-60}
ACTIVATION_POLL_INTERVAL_SECONDS=${ACTIVATION_POLL_INTERVAL_SECONDS:-2}
CURL_CONNECT_TIMEOUT_SECONDS=${CURL_CONNECT_TIMEOUT_SECONDS:-2}
CURL_MAX_TIME_SECONDS=${CURL_MAX_TIME_SECONDS:-5}
ARTIFACT=${1:-}
CHECKSUM_FILE=${2:-}
MANIFEST=${3:-}
RELEASE_ID=${4:-}

fail() { printf 'release failed: %s\n' "$1" >&2; exit 1; }
[[ -f "$ARTIFACT" && -f "$CHECKSUM_FILE" && -f "$MANIFEST" ]] || fail 'usage: release.sh <artifact.tar.gz> <artifact.sha256> <artifact.manifest> <release-id>'
[[ "$RELEASE_ID" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ && "$RELEASE_ID" != *..* ]] || fail 'release-id contains unsafe characters'
[[ "$(sed -n 's/^release_id=//p' "$MANIFEST")" == "$RELEASE_ID" ]] || fail 'release-id does not match artifact manifest'
[[ "${DB_BACKUP_CONFIRMED:-}" == yes ]] || fail 'set DB_BACKUP_CONFIRMED=yes only after verifying a current database backup'
[[ -r "$ENV_FILE" ]] || fail "cannot read $ENV_FILE"
[[ -r "$FRONTEND_ENV_FILE" ]] || fail "cannot read $FRONTEND_ENV_FILE"
expected_frontend_env_sha=$(sed -n 's/^frontend_config_sha256=//p' "$MANIFEST")
if command -v sha256sum >/dev/null 2>&1; then frontend_env_sha=$(sha256sum "$FRONTEND_ENV_FILE" | awk '{print $1}'); else frontend_env_sha=$(shasum -a 256 "$FRONTEND_ENV_FILE" | awk '{print $1}'); fi
[[ -n "$expected_frontend_env_sha" && "$frontend_env_sha" == "$expected_frontend_env_sha" ]] || fail 'server frontend.env does not match the Vite configuration used to build the artifact'

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
VERIFY_SCRIPT="$SCRIPT_DIR/verify-native-release-artifact.sh"
NORMALIZE_PERMISSIONS_SCRIPT="$SCRIPT_DIR/normalize-native-release-permissions.sh"
WAIT_ACTIVATION_SCRIPT="$SCRIPT_DIR/wait-for-native-service-activation.sh"
[[ -x "$VERIFY_SCRIPT" ]] || fail 'release artifact verifier is missing or not executable'
[[ -x "$NORMALIZE_PERMISSIONS_SCRIPT" ]] || fail 'release permission normalization script is missing or not executable'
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
"$VERIFY_SCRIPT" "$ARTIFACT" "$CHECKSUM_FILE" "$MANIFEST"

RELEASES_ROOT="$APP_ROOT/releases"
CURRENT_LINK="$APP_ROOT/current"
TARGET="$RELEASES_ROOT/$RELEASE_ID"
[[ -d "$RELEASES_ROOT" ]] || fail 'releases root does not exist'
[[ ! -e "$TARGET" ]] || fail 'target release already exists'
[[ -L "$CURRENT_LINK" ]] || fail 'current must be an existing symbolic link before release'
previous_release=$(readlink -f "$CURRENT_LINK") || fail 'cannot resolve previous release'
releases_real=$(cd "$RELEASES_ROOT" && pwd -P)
[[ "$previous_release" == "$releases_real/"* && -d "$previous_release" ]] || fail 'previous release is outside releases root'
printf 'Previous release: %s\n' "$(basename "$previous_release")"

staging="$RELEASES_ROOT/.staging-${RELEASE_ID}-$$"
[[ ! -e "$staging" ]] || fail 'staging directory already exists'
mkdir -m 750 "$staging"
cleanup() { cleanup_code=$?; if [[ -n "${staging:-}" && -d "$staging" && "$staging" == "$RELEASES_ROOT/.staging-"* ]]; then find "$staging" -depth -delete; fi; exit "$cleanup_code"; }
trap cleanup EXIT
tar -xzf "$ARTIFACT" -C "$staging"

required_list="$staging/deploy/RELEASE_REQUIRED_FILES.txt"
[[ -f "$required_list" ]] || fail 'staging required-files list is missing'
while IFS= read -r line || [[ -n "$line" ]]; do
  [[ -z "$line" || "$line" == \#* ]] && continue
  kind=${line%%:*}; value=${line#*:}
  case "$kind" in
    file) [[ -f "$staging/$value" ]] || fail "staging required file is missing: $value" ;;
    dir) [[ -d "$staging/$value" ]] || fail "staging required directory is missing: $value" ;;
    glob) compgen -G "$staging/$value" >/dev/null || fail "staging required glob is missing: $value" ;;
    *) fail "unsupported required-files entry: $line" ;;
  esac
done < "$required_list"

trusted_pnpm_policy="$SCRIPT_DIR/../../backend/pnpm-workspace.yaml"
staging_pnpm_policy="$staging/backend/pnpm-workspace.yaml"
[[ -f "$trusted_pnpm_policy" && -f "$staging_pnpm_policy" ]] || fail 'pnpm build policy is missing before dependency installation'
cmp -s "$trusted_pnpm_policy" "$staging_pnpm_policy" || fail 'staging pnpm build policy does not match the trusted policy'

(
  set -a
  source "$ENV_FILE"
  set +a
  cd "$staging/backend"
  "$PNPM_BIN" install --frozen-lockfile
  "$PNPM_BIN" db:generate
  "$NODE_BIN" dist/src/config/config-check.js
  "$PNPM_BIN" prisma migrate deploy
)

RELEASE_OWNER="$RELEASE_OWNER" SERVICE_GROUP="$SERVICE_GROUP" "$NORMALIZE_PERMISSIONS_SCRIPT" "$staging"

command -v "$RUNUSER_BIN" >/dev/null 2>&1 || fail 'runuser is required for pre-activation identity permission checks'
run_as() {
  local identity=$1 test_operator=$2 target_path=$3 description=$4
  "$RUNUSER_BIN" -u "$identity" -- test "$test_operator" "$target_path" \
    || fail "$description"
}
run_as "$SERVICE_USER" -x "$staging" 'service user cannot traverse the normalized release root'
run_as "$SERVICE_USER" -x "$staging/backend" 'service user cannot enter the backend working directory'
run_as "$SERVICE_USER" -r "$staging/backend/dist/src/config/config-check.js" 'service user cannot read config-check.js'
run_as "$SERVICE_USER" -r "$staging/backend/dist/src/main.js" 'service user cannot read main.js'
run_as "$SERVICE_USER" -x "$staging/backend/node_modules" 'service user cannot enter backend/node_modules'
run_as "$NGINX_USER" -x "$staging/dist" 'Nginx user cannot enter frontend dist'
run_as "$NGINX_USER" -r "$staging/dist/index.html" 'Nginx user cannot read frontend index.html'
for required_operational_script in backup-native.sh verify-native-backup.sh restore-native-verification.sh check-runtime-health.sh collect-safe-diagnostics.sh build-native-release-artifact.sh verify-native-release-artifact.sh normalize-native-release-permissions.sh wait-for-native-service-activation.sh release.sh rollback.sh; do
  [[ -f "$staging/deploy/scripts/$required_operational_script" ]] || fail "required operational script is missing before activation: $required_operational_script"
done
printf 'PRE_ACTIVATION_PERMISSION_CHECK=PASS\n'

mv "$staging" "$TARGET"
staging=

atomic_switch() {
  local destination=$1 temporary_link="$APP_ROOT/.current-next-$$-${RANDOM}"
  if [[ -e "$temporary_link" || -L "$temporary_link" ]]; then
    printf 'release failed: temporary current link already exists\n' >&2
    return 1
  fi
  ln -s "$destination" "$temporary_link" || return 1
  if ! ATOMIC_SOURCE="$temporary_link" ATOMIC_DEST="$CURRENT_LINK" "$NODE_BIN" -e "require('fs').renameSync(process.env.ATOMIC_SOURCE, process.env.ATOMIC_DEST)"; then
    find "$temporary_link" -delete 2>/dev/null || true
    return 1
  fi
}
post_activation_checks() {
  "$SYSTEMCTL_BIN" restart "$SERVICE" \
    && wait_for_service_activation \
    && "$NGINX_BIN" -t \
    && "$CURL_BIN" --fail --silent --output /dev/null \
      --connect-timeout "$CURL_CONNECT_TIMEOUT_SECONDS" --max-time "$CURL_MAX_TIME_SECONDS" \
      http://127.0.0.1/ 2>/dev/null
}
recover_previous_release() {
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

atomic_switch "$TARGET"
if ! post_activation_checks; then
  printf 'Activation verification failed; restoring previous release.\n' >&2
  if recover_previous_release; then
    fail 'new release failed activation verification; previous release recovered and failed release retained'
  fi
  fail 'new release failed activation verification and previous release recovery failed; failed release retained'
fi
trap - EXIT
printf 'Release %s activated successfully.\n' "$RELEASE_ID"
