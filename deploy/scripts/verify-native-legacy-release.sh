#!/usr/bin/env bash
set -euo pipefail

export PATH=/usr/local/bin:/usr/bin:/bin
export LC_ALL=C

fail() { printf 'legacy release verification failed: %s\n' "$1" >&2; exit 1; }
sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}
stat_mode() {
  if stat -c '%a' "$1" >/dev/null 2>&1; then stat -c '%a' "$1"; else stat -f '%Lp' "$1"; fi
}
stat_owner() {
  if stat -c '%U' "$1" >/dev/null 2>&1; then stat -c '%U' "$1"; else stat -f '%Su' "$1"; fi
}
stat_group() {
  if stat -c '%G' "$1" >/dev/null 2>&1; then stat -c '%G' "$1"; else stat -f '%Sg' "$1"; fi
}
usage() {
  printf '%s\n' \
    'usage: verify-native-legacy-release.sh <releases-root> <target-release-path> <release-id>' \
    'Requires ALLOW_LEGACY_ROLLBACK=1 and an exact trusted allowlist match.'
}
safe_relative_path() {
  local value=$1
  [[ -n "$value" && "$value" != /* && "$value" != .. && "$value" != ../* && "$value" != */../* && "$value" != */.. ]]
}
policy_value() {
  local key=$1 count value
  count=$(grep -Ec "^${key}=" "$POLICY_FILE")
  [[ "$count" -eq 1 ]] || fail "legacy policy must contain exactly one $key entry"
  value=$(sed -n "s/^${key}=//p" "$POLICY_FILE")
  [[ -n "$value" ]] || fail "legacy policy value is empty: $key"
  printf '%s' "$value"
}

if [[ "${1:-}" == --help || "${1:-}" == -h ]]; then usage; exit 0; fi
[[ "$#" -eq 3 ]] || fail 'three arguments are required; use --help for usage'
[[ "${ALLOW_LEGACY_ROLLBACK:-0}" == 1 ]] || fail 'legacy rollback is disabled; set ALLOW_LEGACY_ROLLBACK=1 for this command only'

RELEASES_ROOT=$1
TARGET=$2
RELEASE_ID=$3
[[ "$RELEASE_ID" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ && "$RELEASE_ID" != *..* ]] || fail 'release-id contains unsafe characters'
[[ "$RELEASES_ROOT" == /* && -d "$RELEASES_ROOT" && ! -L "$RELEASES_ROOT" ]] || fail 'releases root must be an absolute real directory'
[[ "$TARGET" == /* && -d "$TARGET" && ! -L "$TARGET" ]] || fail 'legacy target must be an absolute real directory, not a symbolic link'

releases_real=$(cd "$RELEASES_ROOT" && pwd -P)
target_real=$(cd "$TARGET" && pwd -P)
[[ "$target_real" == "$releases_real/$RELEASE_ID" ]] || fail 'legacy target path does not exactly match the releases root and release ID'

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
POLICY_ROOT=$(cd "$SCRIPT_DIR/../legacy" && pwd -P)
ALLOWLIST="$POLICY_ROOT/LEGACY_RELEASE_ALLOWLIST.txt"
POLICY_FILE="$POLICY_ROOT/$RELEASE_ID.policy"
REQUIRED_FILES="$POLICY_ROOT/$RELEASE_ID.required-files.txt"
SHA256_MANIFEST="$POLICY_ROOT/$RELEASE_ID.sha256"

[[ -f "$ALLOWLIST" && ! -L "$ALLOWLIST" ]] || fail "trusted legacy allowlist is missing or symbolic: $ALLOWLIST"
allowlist_matches=$(awk -v release_id="$RELEASE_ID" '$0 == release_id { count += 1 } END { print count + 0 }' "$ALLOWLIST")
[[ "$allowlist_matches" -eq 1 ]] || fail 'release ID is not exactly and uniquely registered in the legacy allowlist'

for trusted_file in "$POLICY_FILE" "$REQUIRED_FILES" "$SHA256_MANIFEST"; do
  [[ -f "$trusted_file" && ! -L "$trusted_file" ]] || fail "trusted legacy policy file is missing or symbolic: $trusted_file"
done

policy_release_id=$(policy_value release_id)
expected_owner=$(policy_value expected_owner)
expected_group=$(policy_value expected_group)
expected_root_mode=$(policy_value root_mode)
allowed_candidate_file_modes=$(policy_value allowed_candidate_file_modes)
expected_manifest_count=$(policy_value manifest_file_count)
[[ "$policy_release_id" == "$RELEASE_ID" ]] || fail 'legacy policy release ID does not match the target'
[[ "$expected_owner" =~ ^[A-Za-z_][A-Za-z0-9_.-]*$ ]] || fail 'legacy policy owner is invalid'
[[ "$expected_group" =~ ^[A-Za-z_][A-Za-z0-9_.-]*$ ]] || fail 'legacy policy group is invalid'
[[ "$expected_root_mode" =~ ^[0-7]{3,4}$ ]] || fail 'legacy policy root mode is invalid'
[[ "$expected_manifest_count" =~ ^[1-9][0-9]*$ ]] || fail 'legacy policy manifest count is invalid'
[[ "$allowed_candidate_file_modes" =~ ^[0-7]{3,4}(,[0-7]{3,4})*$ ]] || fail 'legacy policy candidate modes are invalid'

actual_root_owner=$(stat_owner "$target_real")
actual_root_group=$(stat_group "$target_real")
actual_root_mode=$(stat_mode "$target_real")
[[ "$actual_root_owner" == "$expected_owner" && "$actual_root_group" == "$expected_group" ]] || fail 'legacy release root owner or group does not match the trusted policy'
[[ "$actual_root_mode" == "$expected_root_mode" ]] || fail 'legacy release root mode does not match the trusted policy'

while IFS= read -r line || [[ -n "$line" ]]; do
  [[ -z "$line" || "$line" == \#* ]] && continue
  kind=${line%%:*}
  remainder=${line#*:}
  case "$kind" in
    dir)
      mode=${remainder%%:*}
      relative_path=${remainder#*:}
      safe_relative_path "$relative_path" || fail "unsafe legacy required directory path: $relative_path"
      required_path="$target_real/$relative_path"
      [[ -d "$required_path" && ! -L "$required_path" ]] || fail "legacy required directory is missing or symbolic: $relative_path"
      [[ "$(stat_mode "$required_path")" == "$mode" ]] || fail "legacy required directory mode does not match: $relative_path"
      ;;
    file)
      relative_path=$remainder
      safe_relative_path "$relative_path" || fail "unsafe legacy required file path: $relative_path"
      required_path="$target_real/$relative_path"
      [[ -f "$required_path" && ! -L "$required_path" ]] || fail "legacy required file is missing or symbolic: $relative_path"
      ;;
    *) fail "unsupported legacy required-files entry: $line" ;;
  esac
done < "$REQUIRED_FILES"

bad_owner_path=$(find "$target_real" -xdev ! -type l \( ! -user "$expected_owner" -o ! -group "$expected_group" \) -print -quit)
[[ -z "$bad_owner_path" ]] || fail "legacy release contains an unexpected owner or group: ${bad_owner_path#"$target_real"/}"
world_writable_path=$(find "$target_real" -xdev ! -type l -perm -0002 -print -quit)
[[ -z "$world_writable_path" ]] || fail "legacy release contains a world-writable path: ${world_writable_path#"$target_real"/}"

while IFS= read -r -d '' link_path; do
  resolved=$(readlink -f "$link_path") || fail "legacy release contains an unresolved symbolic link: ${link_path#"$target_real"/}"
  [[ "$resolved" == "$target_real/"* ]] || fail "legacy release symbolic link escapes the target: ${link_path#"$target_real"/}"
done < <(find "$target_real" -xdev -type l -print0)

manifest_count=0
previous_path=
while IFS= read -r line || [[ -n "$line" ]]; do
  [[ "$line" =~ ^[0-9a-f]{64}[[:space:]][[:space:]].+ ]] || fail 'legacy SHA-256 manifest contains an invalid line'
  expected_sha=${line%% *}
  relative_path=${line#*  }
  safe_relative_path "$relative_path" || fail "unsafe legacy manifest path: $relative_path"
  [[ -z "$previous_path" || "$relative_path" > "$previous_path" ]] || fail 'legacy SHA-256 manifest paths are not strictly sorted and unique'
  previous_path=$relative_path
  case "$relative_path" in
    .env|*/.env|*.env|*/env/*|uploads/*|*/uploads/*|backups/*|*/backups/*|logs/*|*/logs/*|cache/*|*/cache/*)
      fail "legacy SHA-256 manifest contains a prohibited path: $relative_path"
      ;;
  esac
  candidate="$target_real/$relative_path"
  [[ -f "$candidate" && ! -L "$candidate" ]] || fail "legacy manifest file is missing or symbolic: $relative_path"
  candidate_real=$(readlink -f "$candidate") || fail "cannot resolve legacy manifest file: $relative_path"
  [[ "$candidate_real" == "$target_real/"* ]] || fail "legacy manifest file escapes the target: $relative_path"
  actual_mode=$(stat_mode "$candidate")
  case ",$allowed_candidate_file_modes," in
    *",$actual_mode,"*) ;;
    *) fail "legacy manifest file mode is not allowed: $relative_path" ;;
  esac
  if [[ -x "$candidate" && "$relative_path" != deploy/scripts/* ]]; then
    fail "legacy manifest has an executable outside deploy/scripts: $relative_path"
  fi
  actual_sha=$(sha256_file "$candidate")
  [[ "$actual_sha" == "$expected_sha" ]] || fail "legacy SHA-256 manifest verification failed: $relative_path"
  manifest_count=$((manifest_count + 1))
done < "$SHA256_MANIFEST"
[[ "$manifest_count" -eq "$expected_manifest_count" ]] || fail 'legacy SHA-256 manifest file count does not match the trusted policy'

printf 'LEGACY_RELEASE_ALLOWLIST_CHECK=PASS\n'
printf 'LEGACY_RELEASE_REQUIRED_FILES_CHECK=PASS\n'
printf 'LEGACY_RELEASE_PERMISSION_CHECK=PASS\n'
printf 'LEGACY_RELEASE_PATH_BOUNDARY_CHECK=PASS\n'
printf 'LEGACY_RELEASE_SHA256_CHECK=PASS\n'
printf 'LEGACY_RELEASE_VERIFICATION=PASS\n'
