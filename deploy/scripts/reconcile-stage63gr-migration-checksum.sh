#!/usr/bin/env bash
set -euo pipefail
umask 077

TARGET_MIGRATION='20260717081723_pnpm_prisma_migrate_status'
FOLLOWING_MIGRATION='20260717195000_align_schema_defaults_and_indexes'
STAGE63E_MIGRATION='20260803090000_add_product_ips_and_metadata'
OLD_CHECKSUM='e063031d8cf9fe257fa86ae89512c60aeafe869310e3f935709ab1189395ca06'
NEW_CHECKSUM='8fa67d7ed945a9208298bd5b90d4dd945f22d1d29a72961f089074a1a58da76d'
APPLY=false
BACKEND_DIR=''

fail() { printf 'stage63gr checksum reconciliation failed: %s\n' "$1" >&2; exit 1; }
usage() {
  printf '%s\n' \
    'usage: reconcile-stage63gr-migration-checksum.sh [--backend <path>] [--apply]' \
    'Default mode is read-only dry-run. --apply updates only the unique successful target row checksum.'
}
while [[ $# -gt 0 ]]; do
  case "$1" in
    --apply) APPLY=true; shift ;;
    --backend) [[ $# -ge 2 ]] || fail '--backend requires a path'; BACKEND_DIR=$2; shift 2 ;;
    --help|-h) usage; exit 0 ;;
    *) fail "unknown argument: $1" ;;
  esac
done

if [[ -z "$BACKEND_DIR" ]]; then
  SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
  BACKEND_DIR=$(cd "$SCRIPT_DIR/../../backend" && pwd -P)
else
  BACKEND_DIR=$(cd "$BACKEND_DIR" && pwd -P)
fi
[[ -f "$BACKEND_DIR/prisma/schema.prisma" ]] || fail "backend path is invalid: $BACKEND_DIR"
target_file="$BACKEND_DIR/prisma/migrations/$TARGET_MIGRATION/migration.sql"
[[ -f "$target_file" ]] || fail 'target migration file is missing'
[[ -n "${DATABASE_URL:-}" ]] || {
  if [[ -f "$BACKEND_DIR/.env" ]]; then
    set -a; source "$BACKEND_DIR/.env"; set +a
  fi
}
[[ -n "${DATABASE_URL:-}" ]] || fail 'DATABASE_URL is not configured'
SAFE_DATABASE_URL="$(INPUT_DATABASE_URL="$DATABASE_URL" node -e 'const u=new URL(process.env.INPUT_DATABASE_URL);u.searchParams.delete("schema");process.stdout.write(u.toString())')"
actual_new_checksum=$(sha256sum "$target_file" | awk '{print $1}')
[[ "$actual_new_checksum" == "$NEW_CHECKSUM" ]] || fail 'target migration file SHA-256 does not match the approved repaired checksum'

expected_file=$(mktemp "${TMPDIR:-/tmp}/stage63gr-expected.XXXXXX")
database_file=$(mktemp "${TMPDIR:-/tmp}/stage63gr-database.XXXXXX")
cleanup() { rm -f "$expected_file" "$database_file"; }
trap cleanup EXIT

status_counts=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL), count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NOT NULL), count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL), count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NOT NULL) FROM \"_prisma_migrations\" WHERE migration_name='$TARGET_MIGRATION'")
IFS='|' read -r target_success_count target_rolled_back_count target_failed_count target_invalid_count <<< "$status_counts"
target_total=$((target_success_count + target_rolled_back_count + target_failed_count + target_invalid_count))
[[ "$target_total" -gt 0 ]] || fail 'target migration has no metadata rows'
[[ "$target_success_count" == 1 ]] || fail "target migration SUCCESS row count is $target_success_count, expected 1"
[[ "$target_failed_count" == 0 ]] || fail "target migration has $target_failed_count unresolved failed row(s)"
[[ "$target_invalid_count" == 0 ]] || fail "target migration has $target_invalid_count invalid row(s)"
success_id=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT id FROM \"_prisma_migrations\" WHERE migration_name='$TARGET_MIGRATION' AND finished_at IS NOT NULL AND rolled_back_at IS NULL")
stored_checksum=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT checksum FROM \"_prisma_migrations\" WHERE id='$success_id' AND migration_name='$TARGET_MIGRATION'")
following_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT count(*) FROM \"_prisma_migrations\" WHERE migration_name='$FOLLOWING_MIGRATION' AND finished_at IS NOT NULL AND rolled_back_at IS NULL")
[[ "$following_count" == 1 ]] || fail 'following schema-alignment migration is not successfully completed'
successful_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')
failed_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NULL AND rolled_back_at IS NULL')
invalid_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NOT NULL')
[[ "$failed_count" == 0 ]] || fail "migration set contains $failed_count unresolved failed row(s)"
[[ "$invalid_count" == 0 ]] || fail "migration set contains $invalid_count invalid row(s)"
stage63e_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT count(*) FROM \"_prisma_migrations\" WHERE migration_name='$STAGE63E_MIGRATION' AND finished_at IS NOT NULL AND rolled_back_at IS NULL")
case "$successful_count:$stage63e_count" in 28:0|29:1) ;; *) fail "unexpected migration baseline: successful=$successful_count stage63e_success=$stage63e_count" ;; esac

find "$BACKEND_DIR/prisma/migrations" -mindepth 1 -maxdepth 1 -type d -exec basename {} \; | sort > "$expected_file"
psql -X -q "$SAFE_DATABASE_URL" -Atc 'SELECT DISTINCT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name' > "$database_file"
if [[ "$successful_count" == 28 ]]; then
  filtered_file=$(mktemp "${TMPDIR:-/tmp}/stage63gr-filtered.XXXXXX")
  grep -Fvx "$STAGE63E_MIGRATION" "$expected_file" > "$filtered_file"
  mv "$filtered_file" "$expected_file"
fi
[[ "$successful_count" == "$(wc -l < "$expected_file" | tr -d ' ')" ]] || fail 'successful migration count does not match approved release collection'
diff -u "$expected_file" "$database_file" >/dev/null || fail 'successful migration names do not match approved release collection'

case "$stored_checksum" in
  "$NEW_CHECKSUM") printf 'stage63gr_checksum_reconciliation=ALREADY_RECONCILED\n'; exit 0 ;;
  "$OLD_CHECKSUM")
    if [[ "$APPLY" != true ]]; then
      printf 'stage63gr_checksum_reconciliation=DRY_RUN\nunique_success_row=PASS\nrolled_back_rows_preserved=PASS\n'; exit 0
    fi
    rollback_fingerprint_before=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT coalesce(string_agg(id::text||'|'||checksum||'|'||started_at::text||'|'||rolled_back_at::text||'|'||coalesce(logs,''), E'\\n' ORDER BY started_at,id),'') FROM \"_prisma_migrations\" WHERE migration_name='$TARGET_MIGRATION' AND rolled_back_at IS NOT NULL")
    total_rows_before=$(psql -X -q "$SAFE_DATABASE_URL" -Atc 'SELECT count(*) FROM "_prisma_migrations"')
    affected_rows=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "BEGIN; UPDATE \"_prisma_migrations\" SET checksum = '$NEW_CHECKSUM' WHERE id='$success_id' AND migration_name='$TARGET_MIGRATION' AND checksum='$OLD_CHECKSUM' AND finished_at IS NOT NULL AND rolled_back_at IS NULL; SELECT count(*) FROM \"_prisma_migrations\" WHERE id='$success_id' AND checksum='$NEW_CHECKSUM'; COMMIT;" | tail -1)
    [[ "$affected_rows" == 1 ]] || fail "checksum update affected $affected_rows row(s), expected 1"
    verified_checksum=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT checksum FROM \"_prisma_migrations\" WHERE id='$success_id' AND migration_name='$TARGET_MIGRATION'")
    [[ "$verified_checksum" == "$NEW_CHECKSUM" ]] || fail 'unique SUCCESS checksum did not match after apply'
    rollback_fingerprint_after=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT coalesce(string_agg(id::text||'|'||checksum||'|'||started_at::text||'|'||rolled_back_at::text||'|'||coalesce(logs,''), E'\\n' ORDER BY started_at,id),'') FROM \"_prisma_migrations\" WHERE migration_name='$TARGET_MIGRATION' AND rolled_back_at IS NOT NULL")
    total_rows_after=$(psql -X -q "$SAFE_DATABASE_URL" -Atc 'SELECT count(*) FROM "_prisma_migrations"')
    [[ "$rollback_fingerprint_after" == "$rollback_fingerprint_before" ]] || fail 'rolled-back migration rows changed unexpectedly'
    [[ "$total_rows_after" == "$total_rows_before" ]] || fail 'migration row count changed unexpectedly'
    printf 'stage63gr_checksum_reconciliation=APPLIED\n';;
  *) fail 'unique SUCCESS checksum is neither the approved old nor repaired new checksum' ;;
esac
