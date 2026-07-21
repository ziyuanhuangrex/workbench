-- Stage 38: FileVersion management upload-session target and single current version guard.
ALTER TABLE "upload_sessions" ADD COLUMN IF NOT EXISTS "targetFileAssetId" UUID;
ALTER TABLE "upload_sessions" ADD COLUMN IF NOT EXISTS "changeLog" VARCHAR(1000);
CREATE INDEX IF NOT EXISTS "upload_sessions_targetFileAssetId_idx" ON "upload_sessions"("targetFileAssetId");
CREATE UNIQUE INDEX IF NOT EXISTS "file_versions_single_current_active_idx" ON "file_versions"("fileAssetId") WHERE "isCurrent" = true AND "deletedAt" IS NULL;
