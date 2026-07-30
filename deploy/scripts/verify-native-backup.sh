#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
BACKUP_DIR=${1:-${BACKUP_DIR:-}}
[[ -n "$BACKUP_DIR" && -d "$BACKUP_DIR" ]] || fail 'provide BACKUP_DIR or a backup directory argument'
BACKUP_DIR=$(cd "$BACKUP_DIR" && pwd -P)
manifest=$(find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.manifest' -print -quit)
checksums=$(find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.sha256' -print -quit)
[[ -n "$manifest" && -f "$manifest" ]] || fail 'backup manifest is missing'
[[ -n "$checksums" && -f "$checksums" ]] || fail 'backup checksum file is missing'
grep -q '^result=success$' "$manifest" || fail 'backup manifest does not report success'
db_file=$(sed -n 's/^database_backup_file=//p' "$manifest")
upload_file=$(sed -n 's/^uploads_backup_file=//p' "$manifest")
[[ "$db_file" != */* && "$upload_file" != */* ]] || fail 'manifest contains an unsafe backup filename'
[[ -n "$db_file" && -f "$BACKUP_DIR/$db_file" && -s "$BACKUP_DIR/$db_file" ]] || fail 'database backup is missing or empty'
[[ -n "$upload_file" && -f "$BACKUP_DIR/$upload_file" && -s "$BACKUP_DIR/$upload_file" ]] || fail 'uploads archive is missing or empty'
command -v pg_restore >/dev/null 2>&1 || fail 'pg_restore is required'
command -v tar >/dev/null 2>&1 || fail 'tar is required'
if command -v sha256sum >/dev/null 2>&1; then (cd "$BACKUP_DIR" && sha256sum -c "$checksums" >/dev/null); else (cd "$BACKUP_DIR" && shasum -a 256 -c "$checksums" >/dev/null); fi
pg_restore --list "$BACKUP_DIR/$db_file" >/dev/null
tar -tzf "$BACKUP_DIR/$upload_file" >/dev/null
printf 'Backup verification passed: %s\n' "$BACKUP_DIR"
