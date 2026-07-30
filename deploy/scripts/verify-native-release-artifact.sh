#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() { printf 'release artifact verification failed: %s\n' "$1" >&2; exit 1; }
usage() {
  printf '%s\n' \
    'usage: verify-native-release-artifact.sh <artifact.tar.gz> <artifact.sha256> <artifact.manifest>' \
    'Run from a trusted bootstrap tree that preserves these relative paths:' \
    '  deploy/RELEASE_REQUIRED_FILES.txt' \
    '  deploy/RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt' \
    '  backend/pnpm-workspace.yaml' \
    '  deploy/scripts/verify-native-release-artifact.sh' \
    '  deploy/scripts/check-release-archive-metadata.js' \
    '  deploy/scripts/release.sh' \
    '  deploy/scripts/rollback.sh' \
    '  deploy/scripts/normalize-native-release-permissions.sh' \
    '  deploy/scripts/wait-for-native-service-activation.sh' \
    '  deploy/scripts/verify-native-legacy-release.sh' \
    '  deploy/legacy/LEGACY_RELEASE_ALLOWLIST.txt' \
    '  deploy/legacy/20260724-initial.policy' \
    '  deploy/legacy/20260724-initial.required-files.txt' \
    '  deploy/legacy/20260724-initial.sha256'
}
if [[ "${1:-}" == --help || "${1:-}" == -h ]]; then usage; exit 0; fi
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
TRUSTED_ROOT=$(cd "$SCRIPT_DIR/../.." && pwd -P)
TRUSTED_REQUIRED_LIST="$SCRIPT_DIR/../RELEASE_REQUIRED_FILES.txt"
TRUSTED_BOOTSTRAP_LIST="$SCRIPT_DIR/../RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt"
TRUSTED_PNPM_POLICY="$SCRIPT_DIR/../../backend/pnpm-workspace.yaml"
TRUSTED_METADATA_CHECKER="$SCRIPT_DIR/check-release-archive-metadata.js"
TRUSTED_RELEASE_SCRIPT="$SCRIPT_DIR/release.sh"
TRUSTED_ROLLBACK_SCRIPT="$SCRIPT_DIR/rollback.sh"
TRUSTED_NORMALIZE_SCRIPT="$SCRIPT_DIR/normalize-native-release-permissions.sh"
TRUSTED_WAIT_SCRIPT="$SCRIPT_DIR/wait-for-native-service-activation.sh"
[[ -f "$TRUSTED_REQUIRED_LIST" ]] || fail "trusted baseline file is missing: $TRUSTED_REQUIRED_LIST"
[[ -f "$TRUSTED_BOOTSTRAP_LIST" ]] || fail "trusted baseline file is missing: $TRUSTED_BOOTSTRAP_LIST"
[[ -f "$TRUSTED_PNPM_POLICY" ]] || fail "trusted baseline file is missing: $TRUSTED_PNPM_POLICY"
[[ -f "$TRUSTED_METADATA_CHECKER" ]] || fail "trusted baseline file is missing: $TRUSTED_METADATA_CHECKER"
[[ -f "$TRUSTED_RELEASE_SCRIPT" ]] || fail "trusted baseline file is missing: $TRUSTED_RELEASE_SCRIPT"
[[ -f "$TRUSTED_ROLLBACK_SCRIPT" ]] || fail "trusted baseline file is missing: $TRUSTED_ROLLBACK_SCRIPT"
[[ -f "$TRUSTED_NORMALIZE_SCRIPT" ]] || fail "trusted baseline file is missing: $TRUSTED_NORMALIZE_SCRIPT"
[[ -f "$TRUSTED_WAIT_SCRIPT" ]] || fail "trusted baseline file is missing: $TRUSTED_WAIT_SCRIPT"
grep -Fq 'wait-for-native-service-activation.sh' "$TRUSTED_RELEASE_SCRIPT" || fail 'trusted release script does not use the activation wait policy'
grep -Fq 'wait-for-native-service-activation.sh' "$TRUSTED_ROLLBACK_SCRIPT" || fail 'trusted rollback script does not use the activation wait policy'
while IFS= read -r bootstrap_path || [[ -n "$bootstrap_path" ]]; do
  [[ -z "$bootstrap_path" || "$bootstrap_path" == \#* ]] && continue
  [[ -f "$TRUSTED_ROOT/$bootstrap_path" ]] || fail "trusted baseline file is missing: $TRUSTED_ROOT/$bootstrap_path"
done < "$TRUSTED_BOOTSTRAP_LIST"
validate_pnpm_policy() {
  local policy_file=$1 dependency
  grep -Eq '^packages:[[:space:]]*$' "$policy_file" || fail 'pnpm build policy is missing packages'
  grep -Eq '^[[:space:]]*-[[:space:]]*"\."[[:space:]]*$' "$policy_file" || fail 'pnpm build policy must scope the backend workspace to dot'
  grep -Eq '^strictDepBuilds:[[:space:]]*true[[:space:]]*$' "$policy_file" || fail 'pnpm build policy must enable strictDepBuilds'
  grep -Eq '^allowBuilds:[[:space:]]*$' "$policy_file" || fail 'pnpm build policy is missing allowBuilds'
  grep -Eq 'dangerouslyAllowAllBuilds|onlyBuiltDependencies|ignoredBuiltDependencies' "$policy_file" && fail 'pnpm build policy contains a prohibited bypass'
  grep -Eq '^[[:space:]]*"\*"[[:space:]]*:' "$policy_file" && fail 'pnpm build policy must not approve a wildcard'
  for dependency in '@prisma/client' '@prisma/engines' 'prisma' 'unrs-resolver'; do
    grep -Fq "  \"$dependency\": true" "$policy_file" || fail "pnpm build policy is missing approved dependency: $dependency"
  done
  [[ "$(grep -Ec '^[[:space:]]+[^#].*:[[:space:]]*true[[:space:]]*$' "$policy_file")" -eq 4 ]] || fail 'pnpm build policy must approve exactly four dependencies'
}
validate_pnpm_policy "$TRUSTED_PNPM_POLICY"
ARTIFACT=${1:-}
CHECKSUM_FILE=${2:-}
MANIFEST=${3:-}
[[ -f "$ARTIFACT" && -s "$ARTIFACT" ]] || fail 'artifact is missing or empty'
[[ -f "$CHECKSUM_FILE" && -s "$CHECKSUM_FILE" ]] || fail 'checksum file is missing or empty'
[[ -f "$MANIFEST" && -s "$MANIFEST" ]] || fail 'manifest is missing or empty'
artifact_dir=$(cd "$(dirname "$ARTIFACT")" && pwd -P)
artifact_name=$(basename "$ARTIFACT")
[[ "$(dirname "$CHECKSUM_FILE")" == "$(dirname "$ARTIFACT")" && "$(dirname "$MANIFEST")" == "$(dirname "$ARTIFACT")" ]] || fail 'artifact, checksum and manifest must share one directory'
if command -v sha256sum >/dev/null 2>&1; then (cd "$artifact_dir" && sha256sum -c "$(basename "$CHECKSUM_FILE")" >/dev/null); else (cd "$artifact_dir" && shasum -a 256 -c "$(basename "$CHECKSUM_FILE")" >/dev/null); fi
node "$TRUSTED_METADATA_CHECKER" "$ARTIFACT" || fail 'archive contains prohibited macOS extended metadata'
grep -q '^result=success$' "$MANIFEST" || fail 'manifest does not report success'
grep -q '^release_permission_policy=stage59c-v1-root-0751-private-0750-0640-dist-0755-0644$' "$MANIFEST" || fail 'manifest does not declare the Stage 59C permission policy'
grep -Eq '^macos_xattr_handling=.+$' "$MANIFEST" || fail 'manifest does not describe macOS extended-attribute handling'
grep -q '^archive_extended_metadata_scan=passed$' "$MANIFEST" || fail 'manifest does not report the archive metadata scan'
grep -q '^trusted_verification_bootstrap_policy=stage59d-v1$' "$MANIFEST" || fail 'manifest does not declare the trusted bootstrap policy'
grep -q '^activation_wait_policy=stage59e-v1-systemd-health-readiness-total-timeout$' "$MANIFEST" || fail 'manifest does not declare the Stage 59E activation wait policy'
grep -q '^activation_timeout_default_seconds=60$' "$MANIFEST" || fail 'manifest does not declare the activation timeout default'
grep -q '^activation_poll_interval_default_seconds=2$' "$MANIFEST" || fail 'manifest does not declare the activation poll interval default'
[[ "$(sed -n 's/^artifact_file=//p' "$MANIFEST")" == "$artifact_name" ]] || fail 'manifest artifact filename does not match'
expected_sha=$(sed -n 's/^artifact_sha256=//p' "$MANIFEST")
if command -v sha256sum >/dev/null 2>&1; then actual_sha=$(sha256sum "$ARTIFACT" | awk '{print $1}'); else actual_sha=$(shasum -a 256 "$ARTIFACT" | awk '{print $1}'); fi
[[ -n "$expected_sha" && "$expected_sha" == "$actual_sha" ]] || fail 'manifest SHA-256 does not match'

list_file=$(mktemp "${TMPDIR:-/tmp}/workbench-release-list-XXXXXX")
extract_dir=$(mktemp -d "${TMPDIR:-/tmp}/workbench-release-verify-XXXXXX")
cleanup() { cleanup_code=$?; [[ -f "$list_file" ]] && find "$list_file" -delete; if [[ -d "$extract_dir" && "$extract_dir" == *workbench-release-verify-* ]]; then find "$extract_dir" -depth -delete; fi; exit "$cleanup_code"; }
trap cleanup EXIT
tar -tzf "$ARTIFACT" > "$list_file"
awk '$0 ~ /^\// || $0 ~ /(^|\/)\.\.($|\/)/ {bad=1} END {exit bad}' "$list_file" || fail 'archive contains an unsafe path'
if grep -E '(^|/)(\.git|node_modules|uploads|backups|\.local-backups|\.local-diagnostics|\.restore-verification)(/|$)|(^|/)\._|(^|/)\.DS_Store$|(^|/)(\.env|\.env\.local|\.env\.docker|backend\.env|frontend\.env|monitoring\.production\.env|\.pgpass)$|\.(dump|backup|log|pem|key|p12|pfx)$' "$list_file" >/dev/null; then fail 'archive contains a prohibited path category'; fi
tar -xzf "$ARTIFACT" -C "$extract_dir"
if find "$extract_dir" -type l -print -quit | grep -q .; then fail 'archive contains a symbolic link'; fi
required_list="$extract_dir/deploy/RELEASE_REQUIRED_FILES.txt"
[[ -f "$required_list" ]] || fail 'archive required-files list is missing'
cmp -s "$TRUSTED_REQUIRED_LIST" "$required_list" || fail 'archive required-files list does not match the trusted release policy'
archive_pnpm_policy="$extract_dir/backend/pnpm-workspace.yaml"
[[ -f "$archive_pnpm_policy" ]] || fail 'archive pnpm build policy is missing'
cmp -s "$TRUSTED_PNPM_POLICY" "$archive_pnpm_policy" || fail 'archive pnpm build policy does not match the trusted policy'
validate_pnpm_policy "$archive_pnpm_policy"
while IFS= read -r line || [[ -n "$line" ]]; do
  [[ -z "$line" || "$line" == \#* ]] && continue
  kind=${line%%:*}; value=${line#*:}
  case "$kind" in
    file) [[ -f "$extract_dir/$value" ]] || fail "required file is missing: $value" ;;
    dir) [[ -d "$extract_dir/$value" ]] || fail "required directory is missing: $value" ;;
    glob) compgen -G "$extract_dir/$value" >/dev/null || fail "required glob is missing: $value" ;;
    *) fail "unsupported required-files entry: $line" ;;
  esac
done < "$TRUSTED_REQUIRED_LIST"
for required_script in backup-native.sh verify-native-backup.sh restore-native-verification.sh check-runtime-health.sh collect-safe-diagnostics.sh build-native-release-artifact.sh verify-native-release-artifact.sh normalize-native-release-permissions.sh wait-for-native-service-activation.sh release.sh rollback.sh; do
  [[ -f "$extract_dir/deploy/scripts/$required_script" ]] || fail "required deployment script is missing: $required_script"
done
cmp -s "$TRUSTED_RELEASE_SCRIPT" "$extract_dir/deploy/scripts/release.sh" || fail 'archive release.sh does not match the trusted permission-normalizing release logic'
cmp -s "$TRUSTED_ROLLBACK_SCRIPT" "$extract_dir/deploy/scripts/rollback.sh" || fail 'archive rollback.sh does not match the trusted recovery logic'
cmp -s "$TRUSTED_NORMALIZE_SCRIPT" "$extract_dir/deploy/scripts/normalize-native-release-permissions.sh" || fail 'archive permission normalization script does not match the trusted logic'
cmp -s "$TRUSTED_WAIT_SCRIPT" "$extract_dir/deploy/scripts/wait-for-native-service-activation.sh" || fail 'archive activation wait script does not match the trusted logic'
cmp -s "$TRUSTED_METADATA_CHECKER" "$extract_dir/deploy/scripts/check-release-archive-metadata.js" || fail 'archive metadata checker does not match the trusted logic'
[[ -f "$extract_dir/backend/prisma/schema.prisma" && -d "$extract_dir/backend/prisma/migrations" ]] || fail 'Prisma schema or migrations are missing'
[[ -f "$extract_dir/dist/index.html" && -f "$extract_dir/backend/dist/src/main.js" && -f "$extract_dir/backend/dist/src/config/config-check.js" ]] || fail 'frontend or backend runtime artifacts are missing'
printf 'RELEASE_ARTIFACT_VERIFICATION=PASS\n'
