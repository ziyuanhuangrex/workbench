#!/usr/bin/env bash
set -euo pipefail

export PATH=/usr/local/bin:/usr/bin:/bin
export LC_ALL=C
umask 077

PROJECT_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
SOURCE_ROLLBACK="$PROJECT_ROOT/deploy/scripts/rollback.sh"
SOURCE_LEGACY_VERIFY="$PROJECT_ROOT/deploy/scripts/verify-native-legacy-release.sh"
PRODUCTION_ALLOWLIST="$PROJECT_ROOT/deploy/legacy/LEGACY_RELEASE_ALLOWLIST.txt"
PRODUCTION_MANIFEST="$PROJECT_ROOT/deploy/legacy/20260724-initial.sha256"
TEMP_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/workbench-stage59h-tests-XXXXXX")
APP_ROOT="$TEMP_ROOT/app"
TRUSTED_ROOT="$TEMP_ROOT/trusted"
ROLLBACK="$TRUSTED_ROOT/deploy/scripts/rollback.sh"
LEGACY_VERIFY="$TRUSTED_ROOT/deploy/scripts/verify-native-legacy-release.sh"
FAKE_SYSTEMCTL="$TEMP_ROOT/fake-systemctl"
FAKE_RUNUSER="$TEMP_ROOT/fake-runuser"
CURRENT="$APP_ROOT/current"
RELEASES="$APP_ROOT/releases"
CURRENT_ID=modern-current
LEGACY_ID=20260724-initial
tests_run=0

cleanup() {
  cleanup_code=$?
  if [[ -d "$TEMP_ROOT" && "$TEMP_ROOT" == *workbench-stage59h-tests-* ]]; then
    find "$TEMP_ROOT" -depth -delete
  fi
  exit "$cleanup_code"
}
trap cleanup EXIT

fail() { printf 'STAGE59H_POLICY_TEST=FAILED test=%s\n' "$1" >&2; exit 1; }
pass() { tests_run=$((tests_run + 1)); printf 'PASS: %s\n' "$1"; }
sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1"
  else
    shasum -a 256 "$1"
  fi
}
expect_failure() {
  local name=$1 expected=$2 output_file="$TEMP_ROOT/output-$tests_run.txt"
  shift 2
  if "$@" >"$output_file" 2>&1; then
    fail "$name unexpectedly succeeded"
  fi
  if ! grep -Fq "$expected" "$output_file"; then
    sed -n '1,80p' "$output_file" >&2
    fail "$name did not report the expected rejection"
  fi
  pass "$name"
}
assert_current() {
  local expected_id=$1
  [[ "$(basename "$(readlink -f "$CURRENT")")" == "$expected_id" ]] || fail "current is not $expected_id"
}
reset_current() {
  local target=$1 next="$APP_ROOT/.test-current-next-$$-$RANDOM"
  ln -s "$RELEASES/$target" "$next"
  ATOMIC_SOURCE="$next" ATOMIC_DEST="$CURRENT" node -e 'require("fs").renameSync(process.env.ATOMIC_SOURCE, process.env.ATOMIC_DEST)'
}
write_legacy_manifest() {
  local target="$RELEASES/$LEGACY_ID" manifest="$TRUSTED_ROOT/deploy/legacy/$LEGACY_ID.sha256"
  (
    cd "$target"
    for path in \
      backend/dist/src/config/config-check.js \
      backend/dist/src/main.js \
      backend/package.json \
      backend/prisma/schema.prisma \
      dist/index.html; do
      sha256_file "$path"
    done
  ) > "$manifest"
}
prepare_legacy_target() {
  local target="$RELEASES/$LEGACY_ID"
  mkdir -p \
    "$target/dist" \
    "$target/backend/dist/src/config" \
    "$target/backend/prisma/migrations" \
    "$target/backend/node_modules/@nestjs/core" \
    "$target/backend/node_modules/@prisma/client" \
    "$target/deploy/scripts"
  printf 'frontend\n' > "$target/dist/index.html"
  printf 'main\n' > "$target/backend/dist/src/main.js"
  printf 'config\n' > "$target/backend/dist/src/config/config-check.js"
  printf '{}\n' > "$target/backend/package.json"
  printf 'schema\n' > "$target/backend/prisma/schema.prisma"
  printf '{"main":"index.js"}\n' > "$target/backend/node_modules/@nestjs/core/package.json"
  printf 'module.exports = {}\n' > "$target/backend/node_modules/@nestjs/core/index.js"
  printf '{"main":"index.js"}\n' > "$target/backend/node_modules/@prisma/client/package.json"
  printf 'module.exports = {}\n' > "$target/backend/node_modules/@prisma/client/index.js"
  printf '#!/usr/bin/env bash\nexit 0\n' > "$target/deploy/scripts/preflight.sh"
  find "$target" -type d -exec chmod 750 {} +
  chmod 751 "$target"
  chmod 755 "$target/dist" "$target/deploy/scripts"
  find "$target" -type f -exec chmod 640 {} +
  chmod 644 "$target/dist/index.html"
  chmod 750 "$target/deploy/scripts/preflight.sh"
  write_legacy_manifest
}
prepare_modern_target() {
  local id=$1 target
  target="$RELEASES/$id"
  mkdir -p "$target/backend" "$target/dist"
  printf '{}\n' > "$target/backend/package.json"
  cp "$TRUSTED_ROOT/backend/pnpm-workspace.yaml" "$target/backend/pnpm-workspace.yaml"
  cp "$TRUSTED_ROOT/deploy/RELEASE_REQUIRED_FILES.txt" "$target/deploy-required.tmp"
  mkdir -p "$target/deploy"
  mv "$target/deploy-required.tmp" "$target/deploy/RELEASE_REQUIRED_FILES.txt"
  chmod 751 "$target"
}

mkdir -p "$TRUSTED_ROOT/deploy/scripts" "$TRUSTED_ROOT/deploy/legacy" "$TRUSTED_ROOT/backend" "$RELEASES"
cp "$SOURCE_ROLLBACK" "$ROLLBACK"
cp "$SOURCE_LEGACY_VERIFY" "$LEGACY_VERIFY"
chmod 750 "$ROLLBACK" "$LEGACY_VERIFY"

printf '%s\n' \
  '#!/usr/bin/env bash' \
  'set -euo pipefail' \
  'if [[ "${1:-}" == --check-config ]]; then' \
  "  printf 'ACTIVATION_WAIT_CONFIG=PASS\\n'" \
  '  exit 0' \
  'fi' \
  'if [[ "${FAIL_LEGACY_ACTIVATION:-0}" == 1 && "$(basename "$(readlink -f "$APP_ROOT/current")")" == 20260724-initial ]]; then' \
  "  printf 'ACTIVATION_VERIFICATION=TIMEOUT\\n' >&2" \
  '  exit 1' \
  'fi' \
  "printf 'ACTIVATION_VERIFICATION=PASS\\n'" \
  > "$TRUSTED_ROOT/deploy/scripts/wait-for-native-service-activation.sh"
chmod 750 "$TRUSTED_ROOT/deploy/scripts/wait-for-native-service-activation.sh"

printf '%s\n' '#!/usr/bin/env bash' 'exit 0' > "$FAKE_SYSTEMCTL"
printf '%s\n' \
  '#!/usr/bin/env bash' \
  'set -euo pipefail' \
  '[[ "${1:-}" == -u && -n "${2:-}" && "${3:-}" == -- ]]' \
  'shift 3' \
  'exec "$@"' \
  > "$FAKE_RUNUSER"
chmod 750 "$FAKE_SYSTEMCTL" "$FAKE_RUNUSER"

printf 'file:backend/package.json\ndir:dist\n' > "$TRUSTED_ROOT/deploy/RELEASE_REQUIRED_FILES.txt"
printf 'packages:\n  - "."\nstrictDepBuilds: true\nallowBuilds:\n  "@prisma/client": true\n  "@prisma/engines": true\n  "prisma": true\n  "unrs-resolver": true\n' > "$TRUSTED_ROOT/backend/pnpm-workspace.yaml"
printf '%s\n' "$LEGACY_ID" > "$TRUSTED_ROOT/deploy/legacy/LEGACY_RELEASE_ALLOWLIST.txt"
current_owner=$(id -un)
current_group=$(id -gn)
printf '%s\n' \
  "release_id=$LEGACY_ID" \
  "expected_owner=$current_owner" \
  "expected_group=$current_group" \
  'root_mode=751' \
  'allowed_candidate_file_modes=640,644,750' \
  'manifest_file_count=5' \
  > "$TRUSTED_ROOT/deploy/legacy/$LEGACY_ID.policy"
printf '%s\n' \
  'dir:755:dist' \
  'file:dist/index.html' \
  'dir:750:backend' \
  'dir:750:backend/dist' \
  'file:backend/dist/src/main.js' \
  'file:backend/dist/src/config/config-check.js' \
  'file:backend/package.json' \
  'file:backend/prisma/schema.prisma' \
  'dir:750:backend/prisma/migrations' \
  'dir:750:backend/node_modules' \
  'dir:755:deploy/scripts' \
  'file:deploy/scripts/preflight.sh' \
  > "$TRUSTED_ROOT/deploy/legacy/$LEGACY_ID.required-files.txt"

mkdir -p "$RELEASES/$CURRENT_ID"
chmod 751 "$RELEASES/$CURRENT_ID"
ln -s "$RELEASES/$CURRENT_ID" "$CURRENT"
prepare_legacy_target

[[ "$(grep -Ev '^[[:space:]]*(#|$)' "$PRODUCTION_ALLOWLIST")" == 20260724-initial ]] || fail 'production allowlist is not exact'
[[ "$(wc -l < "$PRODUCTION_MANIFEST" | tr -d ' ')" == 803 ]] || fail 'production manifest count changed'
[[ "$(sha256_file "$PRODUCTION_MANIFEST" | awk '{print $1}')" == 655fd7ea444b8c785c2eb8339dbbdc4bed76d4c8ccf64ac0860b174902e22556 ]] || fail 'production manifest digest changed'
pass 'production legacy baseline is exact and fixed'

grep -Fq 'RUNUSER_BIN=${RUNUSER_BIN:-/usr/sbin/runuser}' "$SOURCE_ROLLBACK" || fail 'trusted rollback does not use the controlled Ubuntu runuser path'
pass 'trusted rollback resolves the Ubuntu runuser path before switching current'

expect_failure 'legacy mode disabled' 'legacy rollback is disabled' \
  env ALLOW_LEGACY_ROLLBACK=0 "$LEGACY_VERIFY" "$RELEASES" "$RELEASES/$LEGACY_ID" "$LEGACY_ID"

mkdir -p "$RELEASES/not-allowlisted"
chmod 751 "$RELEASES/not-allowlisted"
expect_failure 'enabled but target not allowlisted' 'not exactly and uniquely registered' \
  env ALLOW_LEGACY_ROLLBACK=1 "$LEGACY_VERIFY" "$RELEASES" "$RELEASES/not-allowlisted" not-allowlisted

expect_failure 'path traversal release ID' 'unsafe characters' \
  env APP_ROOT="$APP_ROOT" "$ROLLBACK" '../20260724-initial'
assert_current "$CURRENT_ID"

ln -s "$RELEASES/$LEGACY_ID" "$RELEASES/legacy-link"
expect_failure 'symbolic-link target' 'must not be a symbolic link' \
  env APP_ROOT="$APP_ROOT" "$ROLLBACK" legacy-link
assert_current "$CURRENT_ID"

mv "$RELEASES/$LEGACY_ID/backend/package.json" "$TEMP_ROOT/package.json.saved"
expect_failure 'missing required legacy file' 'required file is missing' \
  env ALLOW_LEGACY_ROLLBACK=1 "$LEGACY_VERIFY" "$RELEASES" "$RELEASES/$LEGACY_ID" "$LEGACY_ID"
mv "$TEMP_ROOT/package.json.saved" "$RELEASES/$LEGACY_ID/backend/package.json"

printf 'tampered\n' >> "$RELEASES/$LEGACY_ID/backend/dist/src/main.js"
expect_failure 'legacy SHA-256 mismatch' 'manifest verification failed' \
  env ALLOW_LEGACY_ROLLBACK=1 "$LEGACY_VERIFY" "$RELEASES" "$RELEASES/$LEGACY_ID" "$LEGACY_ID"
printf 'main\n' > "$RELEASES/$LEGACY_ID/backend/dist/src/main.js"
chmod 640 "$RELEASES/$LEGACY_ID/backend/dist/src/main.js"

chmod 777 "$RELEASES/$LEGACY_ID/backend/node_modules/@nestjs/core"
expect_failure 'legacy world-writable permission' 'world-writable path' \
  env ALLOW_LEGACY_ROLLBACK=1 "$LEGACY_VERIFY" "$RELEASES" "$RELEASES/$LEGACY_ID" "$LEGACY_ID"
chmod 750 "$RELEASES/$LEGACY_ID/backend/node_modules/@nestjs/core"

ln -s /private/tmp "$RELEASES/$LEGACY_ID/backend/external-link"
expect_failure 'internal symbolic-link path escape' 'symbolic link escapes the target' \
  env ALLOW_LEGACY_ROLLBACK=1 "$LEGACY_VERIFY" "$RELEASES" "$RELEASES/$LEGACY_ID" "$LEGACY_ID"
find "$RELEASES/$LEGACY_ID/backend/external-link" -delete

cp "$TRUSTED_ROOT/deploy/legacy/$LEGACY_ID.policy" "$TEMP_ROOT/legacy.policy.saved"
awk -v replacement='expected_owner=root' \
  '$0 ~ /^expected_owner=/ { print replacement; next } { print }' \
  "$TEMP_ROOT/legacy.policy.saved" > "$TRUSTED_ROOT/deploy/legacy/$LEGACY_ID.policy"
expect_failure 'legacy owner mismatch' 'root owner or group does not match' \
  env ALLOW_LEGACY_ROLLBACK=1 "$LEGACY_VERIFY" "$RELEASES" "$RELEASES/$LEGACY_ID" "$LEGACY_ID"
mv "$TEMP_ROOT/legacy.policy.saved" "$TRUSTED_ROOT/deploy/legacy/$LEGACY_ID.policy"

ALLOW_LEGACY_ROLLBACK=1 "$LEGACY_VERIFY" "$RELEASES" "$RELEASES/$LEGACY_ID" "$LEGACY_ID" >/dev/null
pass 'registered legacy fixture passes complete verification'

mv "$RELEASES/$LEGACY_ID/backend/package.json" "$TEMP_ROOT/package.json.saved"
expect_failure 'verification failure leaves current unchanged' 'required file is missing' \
  env ALLOW_LEGACY_ROLLBACK=1 APP_ROOT="$APP_ROOT" SYSTEMCTL_BIN="$FAKE_SYSTEMCTL" RUNUSER_BIN="$FAKE_RUNUSER" "$ROLLBACK" "$LEGACY_ID"
assert_current "$CURRENT_ID"
mv "$TEMP_ROOT/package.json.saved" "$RELEASES/$LEGACY_ID/backend/package.json"

prepare_modern_target modern-valid
APP_ROOT="$APP_ROOT" SYSTEMCTL_BIN="$FAKE_SYSTEMCTL" "$ROLLBACK" modern-valid >/dev/null
assert_current modern-valid
pass 'modern release continues through the strict modern policy'
reset_current "$CURRENT_ID"

mkdir -p "$RELEASES/modern-incomplete/deploy" "$RELEASES/modern-incomplete/backend" "$RELEASES/modern-incomplete/dist"
printf 'file:missing-modern-runtime\n' > "$RELEASES/modern-incomplete/deploy/RELEASE_REQUIRED_FILES.txt"
cp "$TRUSTED_ROOT/backend/pnpm-workspace.yaml" "$RELEASES/modern-incomplete/backend/pnpm-workspace.yaml"
expect_failure 'legacy mode cannot bypass incomplete modern release' 'does not match the trusted release policy' \
  env ALLOW_LEGACY_ROLLBACK=1 APP_ROOT="$APP_ROOT" SYSTEMCTL_BIN="$FAKE_SYSTEMCTL" "$ROLLBACK" modern-incomplete
assert_current "$CURRENT_ID"

ALLOW_LEGACY_ROLLBACK=1 APP_ROOT="$APP_ROOT" SYSTEMCTL_BIN="$FAKE_SYSTEMCTL" RUNUSER_BIN="$FAKE_RUNUSER" "$ROLLBACK" "$LEGACY_ID" >/dev/null
assert_current "$LEGACY_ID"
pass 'explicit registered legacy rollback switches current only after verification'
reset_current "$CURRENT_ID"

expect_failure 'legacy activation failure reports rollback failure' 'original release recovered' \
  env ALLOW_LEGACY_ROLLBACK=1 FAIL_LEGACY_ACTIVATION=1 APP_ROOT="$APP_ROOT" SYSTEMCTL_BIN="$FAKE_SYSTEMCTL" RUNUSER_BIN="$FAKE_RUNUSER" "$ROLLBACK" "$LEGACY_ID"
assert_current "$CURRENT_ID"
grep -Fq 'PREVIOUS_RELEASE_RECOVERY=PASS' "$TEMP_ROOT/output-$((tests_run - 1)).txt" || fail 'activation failure did not report successful previous release recovery'
pass 'activation failure restores the pre-rollback release'

printf 'STAGE59H_POLICY_TEST_COUNT=%s\n' "$tests_run"
printf 'STAGE59H_POLICY_TESTS=PASS\n'
