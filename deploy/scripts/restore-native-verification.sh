#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
info() { printf 'INFO: %s\n' "$*"; }
BACKUP_DIR=${1:-${BACKUP_DIR:-}}
[[ -n "$BACKUP_DIR" && -d "$BACKUP_DIR" ]] || fail 'provide BACKUP_DIR or a backup directory argument'
BACKUP_DIR=$(cd "$BACKUP_DIR" && pwd -P)
PGHOST=${PGHOST:-}
PGPORT=${PGPORT:-5432}
PGDATABASE=${PGDATABASE:-}
PGUSER=${PGUSER:-}
PGPASSFILE=${PGPASSFILE:-}
PGMAINTENANCE_DB=${PGMAINTENANCE_DB:-postgres}
KEEP_RESTORE_DB=${KEEP_RESTORE_DB:-no}
KEEP_RESTORE_DIR=${KEEP_RESTORE_DIR:-no}
[[ -n "$PGHOST" && -n "$PGDATABASE" && -n "$PGUSER" && -n "$PGPASSFILE" ]] || fail 'PGHOST, PGDATABASE, PGUSER and PGPASSFILE must be set'
[[ "$PGPORT" =~ ^[0-9]+$ && "$PGPORT" -ge 1 && "$PGPORT" -le 65535 ]] || fail 'PGPORT must be a valid port'
[[ -f "$PGPASSFILE" && -r "$PGPASSFILE" ]] || fail 'PGPASSFILE is not readable'
pass_mode=$(stat -c '%a' "$PGPASSFILE" 2>/dev/null || stat -f '%Lp' "$PGPASSFILE")
[[ "$pass_mode" =~ ^[0-7]+$ && $((10#$pass_mode % 100)) -eq 0 ]] || fail 'PGPASSFILE must not be group/world accessible'
[[ "$KEEP_RESTORE_DB" == yes || "$KEEP_RESTORE_DB" == no ]] || fail 'KEEP_RESTORE_DB must be yes or no'
[[ "$KEEP_RESTORE_DIR" == yes || "$KEEP_RESTORE_DIR" == no ]] || fail 'KEEP_RESTORE_DIR must be yes or no'
command -v psql >/dev/null 2>&1 || fail 'psql is required'
command -v createdb >/dev/null 2>&1 || fail 'createdb is required'
command -v dropdb >/dev/null 2>&1 || fail 'dropdb is required'
command -v pg_restore >/dev/null 2>&1 || fail 'pg_restore is required'
command -v tar >/dev/null 2>&1 || fail 'tar is required'

manifest=$(find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.manifest' -print -quit)
[[ -n "$manifest" ]] || fail 'backup manifest is missing'
db_file=$(sed -n 's/^database_backup_file=//p' "$manifest")
upload_file=$(sed -n 's/^uploads_backup_file=//p' "$manifest")
[[ -n "$db_file" && "$db_file" != */* && -s "$BACKUP_DIR/$db_file" ]] || fail 'database backup is missing or unsafe'
[[ -n "$upload_file" && "$upload_file" != */* && -s "$BACKUP_DIR/$upload_file" ]] || fail 'uploads archive is missing or unsafe'

current_db=$(PGPASSFILE="$PGPASSFILE" psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$PGDATABASE" -Atqc 'select current_database()')
[[ -n "$current_db" && "$current_db" == "$PGDATABASE" ]] || fail 'could not confirm current business database name'
temp_db="workbench_restore_verify_$(date -u +%Y%m%d%H%M%S)_${RANDOM}"
[[ "$temp_db" == workbench_restore_verify_* && "$temp_db" != "$current_db" ]] || fail 'unsafe temporary database name'
if PGPASSFILE="$PGPASSFILE" psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$PGMAINTENANCE_DB" -Atqc "select 1 from pg_database where datname = '$temp_db'" | grep -q 1; then
  fail 'temporary verification database already exists; refusing to overwrite it'
fi
restore_dir=$(mktemp -d "${TMPDIR:-/tmp}/workbench-restore-XXXXXX")
db_created=no
cleanup() {
  cleanup_code=$?
  if [[ "$KEEP_RESTORE_DB" == no && "$db_created" == yes && "$temp_db" == workbench_restore_verify_* && "$temp_db" != "$current_db" ]]; then
    PGPASSFILE="$PGPASSFILE" dropdb --if-exists --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --maintenance-db="$PGMAINTENANCE_DB" "$temp_db" >/dev/null || printf 'WARNING: failed to clean temporary database\n' >&2
  fi
  if [[ "$KEEP_RESTORE_DIR" == no && -n "$restore_dir" && -d "$restore_dir" ]]; then rm -rf -- "$restore_dir"; fi
  exit "$cleanup_code"
}
trap cleanup EXIT

tar -tzf "$BACKUP_DIR/$upload_file" | awk '$0 ~ /^\// || $0 ~ /(^|\/)\.\.($|\/)/ {bad=1} END {exit bad}' || fail 'uploads archive contains an unsafe path'
PGPASSFILE="$PGPASSFILE" createdb --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --maintenance-db="$PGMAINTENANCE_DB" "$temp_db"
db_created=yes
PGPASSFILE="$PGPASSFILE" pg_restore --exit-on-error --no-owner --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$temp_db" "$BACKUP_DIR/$db_file" >/dev/null
public_tables=$(PGPASSFILE="$PGPASSFILE" psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$temp_db" -Atqc "select count(*) from pg_tables where schemaname = 'public'")
[[ "$public_tables" =~ ^[1-9][0-9]*$ ]] || fail 'restored database has no public tables'
key_tables=$(PGPASSFILE="$PGPASSFILE" psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$temp_db" -Atqc "select table_name from information_schema.tables where table_schema = 'public' and table_name in ('User','KnowledgePackage','FileAsset','_prisma_migrations') order by table_name")
[[ -n "$key_tables" ]] || fail 'restored database is missing expected project tables'
tar -xzf "$BACKUP_DIR/$upload_file" --no-same-owner --no-same-permissions -C "$restore_dir"
restored_files=$(find "$restore_dir" -type f -print | wc -l | tr -d ' ')
restored_bytes=$(du -sk "$restore_dir" | awk '{print $1 * 1024}')
[[ "$restored_files" =~ ^[1-9][0-9]*$ ]] || fail 'restored uploads directory contains no files'
info "isolated restore verified: public_tables=$public_tables files=$restored_files bytes=$restored_bytes"
info "temporary database cleanup=$([[ "$KEEP_RESTORE_DB" == no ]] && printf enabled || printf disabled), temporary directory cleanup=$([[ "$KEEP_RESTORE_DIR" == no ]] && printf enabled || printf disabled)"
