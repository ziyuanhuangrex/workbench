#!/usr/bin/env bash
set -euo pipefail

fail() { printf 'release permission normalization failed: %s\n' "$1" >&2; exit 1; }

STAGING_ROOT=${1:-}
RELEASE_OWNER=${RELEASE_OWNER:-root}
SERVICE_GROUP=${SERVICE_GROUP:-knowledge-workbench}

[[ -n "$STAGING_ROOT" && "$STAGING_ROOT" == /* && -d "$STAGING_ROOT" ]] || fail 'an absolute staging directory is required'
[[ "$STAGING_ROOT" == */.staging-* ]] || fail 'target must be a release staging directory'
[[ "$STAGING_ROOT" != / ]] || fail 'filesystem root is not a valid staging directory'

chown -R "$RELEASE_OWNER:$SERVICE_GROUP" "$STAGING_ROOT" || fail 'could not assign the controlled release owner and group'

# Private release content is group-readable. Existing file execute intent is
# preserved for pnpm shims and platform binaries, without making every file executable.
while IFS= read -r -d '' directory; do
  chmod 0750 "$directory"
done < <(find "$STAGING_ROOT" -type d -print0)

while IFS= read -r -d '' file; do
  if [[ -x "$file" ]]; then
    chmod 0750 "$file"
  else
    chmod 0640 "$file"
  fi
done < <(find "$STAGING_ROOT" -type f -print0)

if [[ -d "$STAGING_ROOT/deploy/scripts" ]]; then
  chmod 0755 "$STAGING_ROOT/deploy/scripts"
  while IFS= read -r -d '' script; do
    chmod 0750 "$script"
  done < <(find "$STAGING_ROOT/deploy/scripts" -maxdepth 1 -type f -name '*.sh' -print0)
fi

[[ -d "$STAGING_ROOT/dist" ]] || fail 'frontend dist directory is missing'
while IFS= read -r -d '' directory; do
  chmod 0755 "$directory"
done < <(find "$STAGING_ROOT/dist" -type d -print0)
while IFS= read -r -d '' file; do
  chmod 0644 "$file"
done < <(find "$STAGING_ROOT/dist" -type f -print0)

chmod 0751 "$STAGING_ROOT"
printf 'RELEASE_PERMISSION_NORMALIZATION=PASS\n'
