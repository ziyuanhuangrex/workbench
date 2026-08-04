#!/usr/bin/env bash
set -euo pipefail
umask 077

TARGET_MIGRATION='20260717081723_pnpm_prisma_migrate_status'
FOLLOWING_MIGRATION='20260717195000_align_schema_defaults_and_indexes'
OLD_CHECKSUM='e063031d8cf9fe257fa86ae89512c60aeafe869310e3f935709ab1189395ca06'
NEW_CHECKSUM='8fa67d7ed945a9208298bd5b90d4dd945f22d1d29a72961f089074a1a58da76d'
APPLY=false
BACKEND_DIR=''

fail() { printf 'stage63gr checksum reconciliation failed: %s\n' "$1" >&2; exit 1; }
usage() {
  printf '%s\n' \
    'usage: reconcile-stage63gr-migration-checksum.sh [--backend <path>] [--apply]' \
    'Default mode is read-only dry-run. --apply updates only the target checksum.'
}
while [[ $# -gt 0 ]]; do
  case "$1" in
    --apply) APPLY=true; shift ;;
    --backend)
      [[ $# -ge 2 ]] || fail '--backend requires a path'
      BACKEND_DIR=$2
      shift 2
      ;;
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
[[ -f "$BACKEND_DIR/prisma/migrations/$TARGET_MIGRATION/migration.sql" ]] || fail 'target migration file is missing'
[[ -n "${DATABASE_URL:-}" ]] || {
  if [[ -f "$BACKEND_DIR/.env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "$BACKEND_DIR/.env"
    set +a
  fi
}
[[ -n "${DATABASE_URL:-}" ]] || fail 'DATABASE_URL is not configured'

SAFE_DATABASE_URL="$(INPUT_DATABASE_URL="$DATABASE_URL" node -e '
  const url = new URL(process.env.INPUT_DATABASE_URL);
  url.searchParams.delete("schema");
  process.stdout.write(url.toString());
')"
export SAFE_DATABASE_URL
target_file="$BACKEND_DIR/prisma/migrations/$TARGET_MIGRATION/migration.sql"
actual_new_checksum=$(sha256sum "$target_file" | awk '{print $1}')
[[ "$actual_new_checksum" == "$NEW_CHECKSUM" ]] || fail 'target migration file SHA-256 does not match the approved repaired checksum'

row_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT count(*) FROM \"_prisma_migrations\" WHERE migration_name = '$TARGET_MIGRATION'")
[[ "$row_count" == 1 ]] || fail "target migration row count is $row_count, expected 1"
status=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT CASE WHEN finished_at IS NOT NULL AND rolled_back_at IS NULL THEN 'completed' ELSE 'incomplete' END FROM \"_prisma_migrations\" WHERE migration_name = '$TARGET_MIGRATION'")
[[ "$status" == completed ]] || fail 'target migration is not successfully completed'
stored_checksum=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT checksum FROM \"_prisma_migrations\" WHERE migration_name = '$TARGET_MIGRATION'")
following_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT count(*) FROM \"_prisma_migrations\" WHERE migration_name = '$FOLLOWING_MIGRATION' AND finished_at IS NOT NULL AND rolled_back_at IS NULL")
[[ "$following_count" == 1 ]] || fail 'following schema-alignment migration is not successfully completed'
successful_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')
unfinished_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL')
[[ "$unfinished_count" == 0 ]] || fail "migration set contains $unfinished_count incomplete or rolled-back rows"
stage63e_count=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT count(*) FROM \"_prisma_migrations\" WHERE migration_name = '20260803090000_add_product_ips_and_metadata'")
case "$successful_count:$stage63e_count" in
  28:0|29:1) ;;
  *) fail "unexpected migration baseline: successful=$successful_count stage63e_rows=$stage63e_count" ;;
esac

case "$stored_checksum" in
  "$NEW_CHECKSUM")
    printf 'stage63gr_checksum_reconciliation=ALREADY_RECONCILED\n'
    exit 0
    ;;
  "$OLD_CHECKSUM")
    if [[ "$APPLY" != true ]]; then
      printf 'stage63gr_checksum_reconciliation=DRY_RUN\n'
      printf 'target_migration=%s\n' "$TARGET_MIGRATION"
      printf 'stored_checksum_matches_old=PASS\n'
      printf 'repaired_checksum_matches_file=PASS\n'
      exit 0
    fi
    psql -X -q "$SAFE_DATABASE_URL" <<SQL
BEGIN;
UPDATE "_prisma_migrations"
SET checksum = '$NEW_CHECKSUM'
WHERE migration_name = '$TARGET_MIGRATION'
  AND checksum = '$OLD_CHECKSUM'
  AND finished_at IS NOT NULL
  AND rolled_back_at IS NULL;
DO \$\$
BEGIN
  IF (SELECT count(*) FROM "_prisma_migrations" WHERE migration_name = '$TARGET_MIGRATION' AND checksum = '$NEW_CHECKSUM') <> 1 THEN
    RAISE EXCEPTION 'target migration checksum postcondition failed';
  END IF;
END
\$\$;
COMMIT;
SQL
    verified_checksum=$(psql -X -q "$SAFE_DATABASE_URL" -Atc "SELECT checksum FROM \"_prisma_migrations\" WHERE migration_name = '$TARGET_MIGRATION'")
    [[ "$verified_checksum" == "$NEW_CHECKSUM" ]] || fail 'checksum did not match after apply'
    printf 'stage63gr_checksum_reconciliation=APPLIED\n'
    ;;
  *)
    fail 'stored checksum is neither the approved old nor repaired new checksum'
    ;;
esac
