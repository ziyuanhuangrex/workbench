#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
info() { printf 'INFO: %s\n' "$*"; }

if [[ -n "${BACKUP_ENV_FILE:-}" ]]; then
  [[ -f "$BACKUP_ENV_FILE" && -r "$BACKUP_ENV_FILE" ]] || fail "BACKUP_ENV_FILE is not a readable file"
  set -a
  # shellcheck disable=SC1090
  . "$BACKUP_ENV_FILE"
  set +a
fi

BACKUP_ROOT=${BACKUP_ROOT:-}
UPLOAD_ROOT=${UPLOAD_ROOT:-}
PGHOST=${PGHOST:-}
PGPORT=${PGPORT:-5432}
PGDATABASE=${PGDATABASE:-}
PGUSER=${PGUSER:-}
PGPASSFILE=${PGPASSFILE:-}

[[ -n "$BACKUP_ROOT" ]] || fail 'BACKUP_ROOT must be explicitly set to a safe directory outside the Git worktree'
[[ -n "$UPLOAD_ROOT" ]] || fail 'UPLOAD_ROOT must be explicitly set'
[[ -n "$PGHOST" && -n "$PGDATABASE" && -n "$PGUSER" && -n "$PGPASSFILE" ]] || fail 'PGHOST, PGDATABASE, PGUSER and PGPASSFILE must be explicitly set'
[[ "$PGPORT" =~ ^[0-9]+$ && "$PGPORT" -ge 1 && "$PGPORT" -le 65535 ]] || fail 'PGPORT must be a valid port'
[[ -d "$UPLOAD_ROOT" && -r "$UPLOAD_ROOT" ]] || fail 'UPLOAD_ROOT is missing or unreadable'
[[ -f "$PGPASSFILE" && -r "$PGPASSFILE" ]] || fail 'PGPASSFILE is not a readable file'
pass_mode=$(stat -c '%a' "$PGPASSFILE" 2>/dev/null || stat -f '%Lp' "$PGPASSFILE")
[[ "$pass_mode" =~ ^[0-7]+$ && $((10#$pass_mode % 100)) -eq 0 ]] || fail 'PGPASSFILE must not be group/world accessible'
command -v pg_dump >/dev/null 2>&1 || fail 'pg_dump is required'
command -v sha256sum >/dev/null 2>&1 || command -v shasum >/dev/null 2>&1 || fail 'sha256sum or shasum is required'
command -v tar >/dev/null 2>&1 || fail 'tar is required'

canonical_dir() { (cd "$1" 2>/dev/null && pwd -P); }
mkdir -p -- "$BACKUP_ROOT"
BACKUP_ROOT=$(canonical_dir "$BACKUP_ROOT") || fail 'cannot resolve BACKUP_ROOT'
UPLOAD_ROOT=$(canonical_dir "$UPLOAD_ROOT") || fail 'cannot resolve UPLOAD_ROOT'
[[ "$BACKUP_ROOT" != / && "$BACKUP_ROOT" != /tmp && "$BACKUP_ROOT" != /var/tmp ]] || fail 'BACKUP_ROOT is too broad or temporary'
if command -v git >/dev/null 2>&1 && git_root=$(git rev-parse --show-toplevel 2>/dev/null); then
  git_root=$(canonical_dir "$git_root")
  [[ "$BACKUP_ROOT" != "$git_root" && "$BACKUP_ROOT" != "$git_root/"* ]] || fail 'BACKUP_ROOT must be outside the Git worktree'
fi
[[ "$BACKUP_ROOT" != "$UPLOAD_ROOT" && "$BACKUP_ROOT" != "$UPLOAD_ROOT/"* && "$UPLOAD_ROOT" != "$BACKUP_ROOT/"* ]] || fail 'BACKUP_ROOT and UPLOAD_ROOT must not contain one another'

file_count=$(find "$UPLOAD_ROOT" -type f -print | wc -l | tr -d ' ')
[[ "$file_count" -gt 0 ]] || fail 'UPLOAD_ROOT exists but contains no files; no file backup was created'
total_bytes=$(du -sk "$UPLOAD_ROOT" | awk '{print $1 * 1024}')
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
backup_dir="$BACKUP_ROOT/$timestamp"
[[ ! -e "$backup_dir" ]] || fail "backup directory already exists: $timestamp"
mkdir -m 700 -- "$backup_dir"
cleanup_on_error() { if [[ $? -ne 0 ]]; then rm -rf -- "$backup_dir"; fi; }
trap cleanup_on_error EXIT

db_file="${timestamp}.database.dump"
upload_file="${timestamp}.uploads.tar.gz"
manifest_file="${timestamp}.manifest"
checksums_file="${timestamp}.sha256"
info 'creating PostgreSQL custom-format backup'
PGPASSFILE="$PGPASSFILE" pg_dump --format=custom --file="$backup_dir/$db_file" --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$PGDATABASE"
info 'creating uploads archive'
tar -czf "$backup_dir/$upload_file" -C "$UPLOAD_ROOT" .

sha256() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | awk '{print $1}'; else shasum -a 256 "$1" | awk '{print $1}'; fi; }
db_sha=$(sha256 "$backup_dir/$db_file")
upload_sha=$(sha256 "$backup_dir/$upload_file")
printf '%s  %s\n%s  %s\n' "$db_sha" "$db_file" "$upload_sha" "$upload_file" > "$backup_dir/$checksums_file"
db_size=$(wc -c < "$backup_dir/$db_file" | tr -d ' ')
upload_size=$(wc -c < "$backup_dir/$upload_file" | tr -d ' ')
pg_dump_version=$(pg_dump --version | tr '\n' ' ')
host_id=$(hostname -s 2>/dev/null || printf 'unknown')
app_version=${APP_VERSION:-unknown}
{
  printf 'backup_time_utc=%s\n' "$timestamp"
  printf 'host_id=%s\n' "$host_id"
  printf 'app_version=%s\n' "$app_version"
  printf 'database_backup_file=%s\n' "$db_file"
  printf 'database_backup_size_bytes=%s\n' "$db_size"
  printf 'database_backup_sha256=%s\n' "$db_sha"
  printf 'uploads_backup_file=%s\n' "$upload_file"
  printf 'uploads_backup_size_bytes=%s\n' "$upload_size"
  printf 'uploads_file_count=%s\n' "$file_count"
  printf 'uploads_total_bytes=%s\n' "$total_bytes"
  printf 'pg_dump_version=%s\n' "$pg_dump_version"
  printf 'result=success\n'
} > "$backup_dir/$manifest_file"
chmod 600 "$backup_dir"/*
trap - EXIT
info "backup completed: $backup_dir"
