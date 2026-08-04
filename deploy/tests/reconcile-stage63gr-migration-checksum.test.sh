#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
SCRIPT="$ROOT/deploy/scripts/reconcile-stage63gr-migration-checksum.sh"
TEMP_BACKEND=$(mktemp -d "${TMPDIR:-/tmp}/stage63gr-script-test.XXXXXX")
cleanup() { find "$TEMP_BACKEND" -depth -delete; }
trap cleanup EXIT

bash -n "$SCRIPT"
grep -Fq -- '--apply' "$SCRIPT"
grep -Fq 'BEGIN;' "$SCRIPT"
grep -Fq 'SET checksum =' "$SCRIPT"
grep -Fq 'ALREADY_RECONCILED' "$SCRIPT"

help_output=$(bash "$SCRIPT" --help)
grep -Fq 'Default mode is read-only dry-run' <<<"$help_output"

set +e
mkdir -p "$TEMP_BACKEND/prisma/migrations/20260717081723_pnpm_prisma_migrate_status"
cp "$ROOT/backend/prisma/schema.prisma" "$TEMP_BACKEND/prisma/schema.prisma"
cp "$ROOT/backend/prisma/migrations/20260717081723_pnpm_prisma_migrate_status/migration.sql" "$TEMP_BACKEND/prisma/migrations/20260717081723_pnpm_prisma_migrate_status/migration.sql"
missing_output=$(env -u DATABASE_URL bash "$SCRIPT" --backend "$TEMP_BACKEND" 2>&1)
missing_code=$?
set -e
[[ "$missing_code" -ne 0 ]]
grep -Fq 'DATABASE_URL is not configured' <<<"$missing_output"
! grep -Eq 'postgres(ql)?://|password|token|secret' <<<"$missing_output"

printf 'reconcile_stage63gr_script_contract=PASS\n'
