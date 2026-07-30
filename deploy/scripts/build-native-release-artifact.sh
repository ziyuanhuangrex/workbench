#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() { printf 'release artifact build failed: %s\n' "$1" >&2; exit 1; }
OUTPUT_DIR=${1:-}
REQUESTED_RELEASE_ID=${2:-}
FRONTEND_ENV_FILE=${FRONTEND_ENV_FILE:-}
[[ -n "$OUTPUT_DIR" ]] || fail 'usage: FRONTEND_ENV_FILE=/absolute/path build-native-release-artifact.sh <absolute-output-directory> [release-id]'
[[ "$OUTPUT_DIR" == /* ]] || fail 'output directory must be absolute'
case "$OUTPUT_DIR" in /|/etc|/var|/home) fail 'output directory is too broad' ;; esac

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
PROJECT_ROOT=$(cd "$SCRIPT_DIR/../.." && pwd -P)
if git_root=$(git -C "$PROJECT_ROOT" rev-parse --show-toplevel 2>/dev/null); then
  git_root=$(cd "$git_root" && pwd -P)
else
  fail 'project Git root could not be determined'
fi
if [[ "$OUTPUT_DIR" == "$git_root" || "$OUTPUT_DIR" == "$git_root/"* ]]; then
  [[ "$OUTPUT_DIR" == "$git_root/.release-artifacts" || "$OUTPUT_DIR" == "$git_root/.release-artifacts/"* ]] \
    || fail 'output inside the Git worktree is allowed only under .release-artifacts'
fi
[[ ! -e "$OUTPUT_DIR" ]] || fail 'output directory already exists; refusing to overwrite it'
[[ -n "$FRONTEND_ENV_FILE" && "$FRONTEND_ENV_FILE" == /* && -r "$FRONTEND_ENV_FILE" ]] || fail 'FRONTEND_ENV_FILE must be an absolute readable Vite build environment file'
frontend_env_assignments=()
while IFS= read -r env_line || [[ -n "$env_line" ]]; do
  [[ "$env_line" =~ ^[[:space:]]*$ || "$env_line" =~ ^[[:space:]]*# ]] && continue
  [[ "$env_line" =~ ^[[:space:]]*(VITE_[A-Za-z0-9_]+)=(.*)$ ]] || fail 'FRONTEND_ENV_FILE may contain only comments and VITE_* assignments'
  [[ "$env_line" != *'`'* && "$env_line" != *'$('* ]] || fail 'FRONTEND_ENV_FILE contains unsafe shell syntax'
  frontend_env_assignments+=("${BASH_REMATCH[1]}=${BASH_REMATCH[2]}")
done < "$FRONTEND_ENV_FILE"

full_commit=$(git -C "$PROJECT_ROOT" rev-parse HEAD 2>/dev/null || printf 'nogit')
short_commit=$(git -C "$PROJECT_ROOT" rev-parse --short=12 HEAD 2>/dev/null || printf 'nogit')
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
release_id=${REQUESTED_RELEASE_ID:-${timestamp}-${short_commit}}
[[ "$release_id" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ && "$release_id" != *..* ]] || fail 'release-id contains unsafe characters'
artifact_name="enterprise-knowledge-workbench-${release_id}.tar.gz"
manifest_name="enterprise-knowledge-workbench-${release_id}.manifest"
checksum_name="enterprise-knowledge-workbench-${release_id}.sha256"
stage_dir=$(mktemp -d "${TMPDIR:-/tmp}/workbench-release-stage-XXXXXX")
cleanup() { cleanup_code=$?; if [[ -d "$stage_dir" && "$stage_dir" == *workbench-release-stage-* ]]; then find "$stage_dir" -depth -delete; fi; exit "$cleanup_code"; }
trap cleanup EXIT

printf 'Building frontend...\n'
(
  for frontend_env_assignment in "${frontend_env_assignments[@]}"; do
    export "$frontend_env_assignment"
  done
  cd "$PROJECT_ROOT"
  pnpm run build
)
printf 'Building backend...\n'
(cd "$PROJECT_ROOT/backend" && pnpm build)
[[ -f "$PROJECT_ROOT/dist/index.html" ]] || fail 'frontend build artifact is missing'
[[ -f "$PROJECT_ROOT/backend/dist/src/main.js" && -f "$PROJECT_ROOT/backend/dist/src/config/config-check.js" ]] || fail 'backend build artifacts are missing'

required_list="$PROJECT_ROOT/deploy/RELEASE_REQUIRED_FILES.txt"
[[ -f "$required_list" ]] || fail 'RELEASE_REQUIRED_FILES.txt is missing'
copy_entry() {
  local source_path=$1
  mkdir -p "$stage_dir/$(dirname "$source_path")"
  cp -a "$PROJECT_ROOT/$source_path" "$stage_dir/$source_path"
}
while IFS= read -r line || [[ -n "$line" ]]; do
  [[ -z "$line" || "$line" == \#* ]] && continue
  kind=${line%%:*}
  value=${line#*:}
  case "$kind" in
    file) [[ -f "$PROJECT_ROOT/$value" ]] || fail "required file is missing: $value"; copy_entry "$value" ;;
    dir) [[ -d "$PROJECT_ROOT/$value" ]] || fail "required directory is missing: $value"; copy_entry "$value" ;;
    glob)
      matches=()
      while IFS= read -r match; do matches+=("${match#"$PROJECT_ROOT/"}"); done < <(compgen -G "$PROJECT_ROOT/$value" || true)
      [[ "${#matches[@]}" -gt 0 ]] || fail "required glob has no matches: $value"
      for match in "${matches[@]}"; do copy_entry "$match"; done
      ;;
    *) fail "unsupported required-files entry: $line" ;;
  esac
done < "$required_list"

if find "$stage_dir" -type l -print -quit | grep -q .; then fail 'release content contains a symbolic link'; fi
if find "$stage_dir" \( -name '._*' -o -name '.DS_Store' \) -print -quit | grep -q .; then fail 'release content contains prohibited macOS metadata files'; fi
if find "$stage_dir" -type f \( -name '.env' -o -name '.env.local' -o -name '.env.docker' -o -name 'backend.env' -o -name 'frontend.env' -o -name 'monitoring.production.env' -o -name '.pgpass' -o -name '*.dump' -o -name '*.backup' -o -name '*.log' -o -name '*.pem' -o -name '*.key' -o -name '*.p12' -o -name '*.pfx' \) -print -quit | grep -q .; then fail 'release content contains a prohibited file'; fi
if find "$stage_dir" -type d \( -name '.git' -o -name 'node_modules' -o -name 'uploads' -o -name 'backups' -o -name '.local-backups' -o -name '.local-diagnostics' -o -name '.restore-verification' \) -print -quit | grep -q .; then fail 'release content contains a prohibited directory'; fi

xattr_cleanup=not-required
if [[ "$(uname -s)" == Darwin ]] && command -v xattr >/dev/null 2>&1; then
  xattr -cr "$stage_dir" || fail 'could not clear extended attributes from the temporary release staging directory'
  xattr_cleanup=recursive-xattr-clear
fi

tar_metadata_flags=()
for tar_metadata_option in --no-xattrs --no-mac-metadata; do
  if COPYFILE_DISABLE=1 tar "$tar_metadata_option" -cf /dev/null -C "$stage_dir" deploy/RELEASE_REQUIRED_FILES.txt >/dev/null 2>&1; then
    tar_metadata_flags+=("$tar_metadata_option")
  fi
done
if [[ "${#tar_metadata_flags[@]}" -gt 0 ]]; then
  tar_metadata_strategy=$(IFS=,; printf '%s' "${tar_metadata_flags[*]}")
else
  tar_metadata_strategy=none-supported
fi

mkdir -p -m 700 "$OUTPUT_DIR"
chmod 700 "$OUTPUT_DIR"
COPYFILE_DISABLE=1 tar "${tar_metadata_flags[@]}" -czf "$OUTPUT_DIR/$artifact_name" -C "$stage_dir" .
node "$PROJECT_ROOT/deploy/scripts/check-release-archive-metadata.js" "$OUTPUT_DIR/$artifact_name" \
  || fail 'archive contains prohibited macOS extended metadata'
if tar -tzf "$OUTPUT_DIR/$artifact_name" | grep -E '(^|/)\._|(^|/)\.DS_Store$' >/dev/null; then
  fail 'archive contains prohibited macOS metadata files'
fi
tar -tzf "$OUTPUT_DIR/$artifact_name" | awk '$0 ~ /^\// || $0 ~ /(^|\/)\.\.($|\/)/ {bad=1} END {exit bad}' \
  || fail 'archive contains an unsafe path'
if command -v sha256sum >/dev/null 2>&1; then artifact_sha=$(sha256sum "$OUTPUT_DIR/$artifact_name" | awk '{print $1}'); else artifact_sha=$(shasum -a 256 "$OUTPUT_DIR/$artifact_name" | awk '{print $1}'); fi
if command -v sha256sum >/dev/null 2>&1; then frontend_env_sha=$(sha256sum "$FRONTEND_ENV_FILE" | awk '{print $1}'); else frontend_env_sha=$(shasum -a 256 "$FRONTEND_ENV_FILE" | awk '{print $1}'); fi
printf '%s  %s\n' "$artifact_sha" "$artifact_name" > "$OUTPUT_DIR/$checksum_name"
artifact_size=$(wc -c < "$OUTPUT_DIR/$artifact_name" | tr -d ' ')
migration_count=$(find "$PROJECT_ROOT/backend/prisma/migrations" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ')
if [[ -z "$(git -C "$PROJECT_ROOT" status --porcelain)" ]]; then tree_state=clean; else tree_state=dirty; fi
{
  printf 'build_time_utc=%s\n' "$timestamp"
  printf 'release_id=%s\n' "$release_id"
  printf 'git_commit=%s\n' "$full_commit"
  printf 'git_working_tree=%s\n' "$tree_state"
  printf 'node_version=%s\n' "$(node --version)"
  printf 'pnpm_version=%s\n' "$(pnpm --version)"
  printf 'frontend_build=success\n'
  printf 'frontend_config_sha256=%s\n' "$frontend_env_sha"
  printf 'backend_build=success\n'
  printf 'release_permission_policy=stage59c-v1-root-0751-private-0750-0640-dist-0755-0644\n'
  printf 'macos_xattr_handling=%s+COPYFILE_DISABLE=1+tar-options:%s\n' "$xattr_cleanup" "$tar_metadata_strategy"
  printf 'archive_extended_metadata_scan=passed\n'
  printf 'trusted_verification_bootstrap_policy=stage59d-v1\n'
  printf 'activation_wait_policy=stage59e-v1-systemd-health-readiness-total-timeout\n'
  printf 'activation_timeout_default_seconds=60\n'
  printf 'activation_poll_interval_default_seconds=2\n'
  printf 'prisma_migration_count=%s\n' "$migration_count"
  printf 'artifact_file=%s\n' "$artifact_name"
  printf 'artifact_size_bytes=%s\n' "$artifact_size"
  printf 'artifact_sha256=%s\n' "$artifact_sha"
  printf 'result=success\n'
} > "$OUTPUT_DIR/$manifest_name"
chmod 600 "$OUTPUT_DIR/$artifact_name" "$OUTPUT_DIR/$checksum_name" "$OUTPUT_DIR/$manifest_name"
printf 'RELEASE_ARTIFACT_BUILD=PASS\n'
printf 'artifact=%s\nmanifest=%s\nchecksum=%s\n' "$OUTPUT_DIR/$artifact_name" "$OUTPUT_DIR/$manifest_name" "$OUTPUT_DIR/$checksum_name"
