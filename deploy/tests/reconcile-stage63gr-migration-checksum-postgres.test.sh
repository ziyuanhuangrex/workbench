#!/usr/bin/env bash
set -euo pipefail
umask 077

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
BACKEND="$ROOT/backend"
SCRIPT="$ROOT/deploy/scripts/reconcile-stage63gr-migration-checksum.sh"
TARGET='20260717081723_pnpm_prisma_migrate_status'
OLD='e063031d8cf9fe257fa86ae89512c60aeafe869310e3f935709ab1189395ca06'
NEW='8fa67d7ed945a9208298bd5b90d4dd945f22d1d29a72961f089074a1a58da76d'
DB_NAME="stage63gr_reconcile_test_$(date -u +%Y%m%d%H%M%S)_$RANDOM"
TEMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/stage63gr-reconcile-test.XXXXXX")
DUMP_FILE="$TEMP_DIR/source.dump"

set -a
# shellcheck disable=SC1091
source "$BACKEND/.env"
set +a
SAFE_DATABASE_URL="$(INPUT_DATABASE_URL="$DATABASE_URL" node -e '
  const url = new URL(process.env.INPUT_DATABASE_URL);
  url.searchParams.delete("schema");
  process.stdout.write(url.toString());
')"
clone_url="$(INPUT_DATABASE_URL="$SAFE_DATABASE_URL" TARGET_DATABASE_NAME="$DB_NAME" node -e '
  const url = new URL(process.env.INPUT_DATABASE_URL);
  url.pathname = `/${process.env.TARGET_DATABASE_NAME}`;
  process.stdout.write(url.toString());
')"

cleanup() {
  dropdb --if-exists --maintenance-db="$SAFE_DATABASE_URL" "$DB_NAME" >/dev/null 2>&1 || true
  find "$TEMP_DIR" -depth -delete
}
trap cleanup EXIT

recreate_clone() {
  dropdb --if-exists --maintenance-db="$SAFE_DATABASE_URL" "$DB_NAME" >/dev/null 2>&1 || true
  createdb --maintenance-db="$SAFE_DATABASE_URL" "$DB_NAME"
  pg_restore --no-owner --no-privileges --dbname="$clone_url" "$DUMP_FILE" >/dev/null
}
expect_rejected() {
  local output code
  set +e
  output=$(DATABASE_URL="$clone_url" "$SCRIPT" --backend "$BACKEND" --apply 2>&1)
  code=$?
  set -e
  [[ "$code" -ne 0 ]]
  ! grep -Eq 'postgres(ql)?://' <<<"$output"
}

pg_dump --format=custom --file="$DUMP_FILE" "$SAFE_DATABASE_URL" >/dev/null
recreate_clone

business_before=$(psql -X -q "$clone_url" -Atc 'SELECT (SELECT count(*) FROM products) || '"'"'|'"'"' || (SELECT count(*) FROM knowledge_packages)')
metadata_before=$(psql -X -q "$clone_url" -Atc "SELECT id || '|' || migration_name || '|' || finished_at || '|' || coalesce(rolled_back_at::text, '<NULL>') || '|' || applied_steps_count FROM \"_prisma_migrations\" WHERE migration_name='$TARGET'")
dry_output=$(DATABASE_URL="$clone_url" "$SCRIPT" --backend "$BACKEND")
grep -Fq 'DRY_RUN' <<<"$dry_output"
[[ "$(psql -X -q "$clone_url" -Atc "SELECT checksum FROM \"_prisma_migrations\" WHERE migration_name='$TARGET'")" == "$OLD" ]]
DATABASE_URL="$clone_url" "$SCRIPT" --backend "$BACKEND" --apply >/dev/null
[[ "$(psql -X -q "$clone_url" -Atc "SELECT checksum FROM \"_prisma_migrations\" WHERE migration_name='$TARGET'")" == "$NEW" ]]
DATABASE_URL="$clone_url" "$SCRIPT" --backend "$BACKEND" --apply | grep -Fq 'ALREADY_RECONCILED'
metadata_after=$(psql -X -q "$clone_url" -Atc "SELECT id || '|' || migration_name || '|' || finished_at || '|' || coalesce(rolled_back_at::text, '<NULL>') || '|' || applied_steps_count FROM \"_prisma_migrations\" WHERE migration_name='$TARGET'")
business_after=$(psql -X -q "$clone_url" -Atc 'SELECT (SELECT count(*) FROM products) || '"'"'|'"'"' || (SELECT count(*) FROM knowledge_packages)')
[[ "$metadata_after" == "$metadata_before" ]]
[[ "$business_after" == "$business_before" ]]

recreate_clone
psql -X -q "$clone_url" -c "UPDATE \"_prisma_migrations\" SET checksum='unknown' WHERE migration_name='$TARGET'" >/dev/null
expect_rejected

recreate_clone
psql -X -q "$clone_url" -c "UPDATE \"_prisma_migrations\" SET finished_at=NULL WHERE migration_name='$TARGET'" >/dev/null
expect_rejected

recreate_clone
psql -X -q "$clone_url" -c "UPDATE \"_prisma_migrations\" SET rolled_back_at=now() WHERE migration_name='$TARGET'" >/dev/null
expect_rejected

recreate_clone
psql -X -q "$clone_url" -c "DELETE FROM \"_prisma_migrations\" WHERE migration_name='$TARGET'" >/dev/null
expect_rejected

recreate_clone
psql -X -q "$clone_url" -c "INSERT INTO \"_prisma_migrations\" (id, checksum, migration_name, started_at, rolled_back_at, applied_steps_count) SELECT 'stage63gr-rolled-back-row', checksum, migration_name, started_at, now(), 0 FROM \"_prisma_migrations\" WHERE migration_name='$TARGET'" >/dev/null
DATABASE_URL="$clone_url" "$SCRIPT" --backend "$BACKEND" | grep -Fq 'DRY_RUN'
DATABASE_URL="$clone_url" "$SCRIPT" --backend "$BACKEND" --apply | grep -Fq 'APPLIED'
[[ "$(psql -X -q "$clone_url" -Atc "SELECT count(*) FROM \"_prisma_migrations\" WHERE migration_name='$TARGET' AND finished_at IS NOT NULL AND rolled_back_at IS NULL")" == 1 ]]
[[ "$(psql -X -q "$clone_url" -Atc "SELECT count(*) FROM \"_prisma_migrations\" WHERE migration_name='$TARGET' AND rolled_back_at IS NOT NULL")" == 1 ]]

recreate_clone
psql -X -q "$clone_url" -c "INSERT INTO \"_prisma_migrations\" (id, checksum, migration_name, finished_at, applied_steps_count) SELECT 'stage63gr-success-row', checksum, migration_name, finished_at, applied_steps_count FROM \"_prisma_migrations\" WHERE migration_name='$TARGET'" >/dev/null
expect_rejected

recreate_clone
psql -X -q "$clone_url" -c "INSERT INTO \"_prisma_migrations\" (id, checksum, migration_name, started_at, applied_steps_count) SELECT 'stage63gr-failed-row', checksum, migration_name, now(), 0 FROM \"_prisma_migrations\" WHERE migration_name='$TARGET'" >/dev/null
expect_rejected

recreate_clone
psql -X -q "$clone_url" -c "UPDATE \"_prisma_migrations\" SET finished_at=NULL WHERE migration_name='$TARGET'" >/dev/null
expect_rejected

recreate_clone
TEMP_BACKEND="$TEMP_DIR/backend"
mkdir -p "$TEMP_BACKEND/prisma/migrations/$TARGET"
cp "$BACKEND/prisma/schema.prisma" "$TEMP_BACKEND/prisma/schema.prisma"
cp "$BACKEND/prisma/migrations/$TARGET/migration.sql" "$TEMP_BACKEND/prisma/migrations/$TARGET/migration.sql"
printf '\n-- checksum mismatch fixture\n' >> "$TEMP_BACKEND/prisma/migrations/$TARGET/migration.sql"
set +e
mismatch_output=$(DATABASE_URL="$clone_url" "$SCRIPT" --backend "$TEMP_BACKEND" --apply 2>&1)
mismatch_code=$?
set -e
[[ "$mismatch_code" -ne 0 ]]
grep -Fq 'SHA-256 does not match' <<<"$mismatch_output"
! grep -Eq 'postgres(ql)?://' <<<"$mismatch_output"

dropdb --if-exists --maintenance-db="$SAFE_DATABASE_URL" "$DB_NAME" >/dev/null 2>&1 || true
createdb --maintenance-db="$SAFE_DATABASE_URL" "$DB_NAME"
PARTIAL_BACKEND="$TEMP_DIR/partial-backend"
mkdir -p "$PARTIAL_BACKEND/prisma/migrations"
cp "$BACKEND/prisma/schema.prisma" "$PARTIAL_BACKEND/prisma/schema.prisma"
for migration_dir in "$BACKEND"/prisma/migrations/*; do
  [[ "${migration_dir##*/}" == 20260803090000_add_product_ips_and_metadata ]] && continue
  cp -R "$migration_dir" "$PARTIAL_BACKEND/prisma/migrations/"
done
DATABASE_URL="$clone_url" pnpm --dir "$BACKEND" exec prisma migrate deploy --schema "$PARTIAL_BACKEND/prisma/schema.prisma" >/dev/null
psql -X -q "$clone_url" -c "UPDATE \"_prisma_migrations\" SET checksum='$OLD' WHERE migration_name='$TARGET'" >/dev/null
[[ "$(psql -X -q "$clone_url" -Atc 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')" == 28 ]]
DATABASE_URL="$clone_url" "$SCRIPT" --backend "$BACKEND" >/dev/null
DATABASE_URL="$clone_url" "$SCRIPT" --backend "$BACKEND" --apply >/dev/null
DATABASE_URL="$clone_url" pnpm --dir "$BACKEND" exec prisma migrate deploy >/dev/null
[[ "$(psql -X -q "$clone_url" -Atc 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')" == 29 ]]
DATABASE_URL="$clone_url" pnpm --dir "$BACKEND" exec prisma migrate status 2>&1 | grep -Fq 'Database schema is up to date!'

printf 'reconcile_stage63gr_postgres_matrix=PASS\n'
