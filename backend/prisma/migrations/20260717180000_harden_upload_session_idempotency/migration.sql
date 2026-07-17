-- CreateIndex
CREATE UNIQUE INDEX "upload_sessions_completed_fileAssetId_unique_idx"
ON "upload_sessions"("fileAssetId")
WHERE "fileAssetId" IS NOT NULL AND "status" = 'COMPLETED';

-- CreateIndex
CREATE UNIQUE INDEX "upload_sessions_completed_fileVersionId_unique_idx"
ON "upload_sessions"("fileVersionId")
WHERE "fileVersionId" IS NOT NULL AND "status" = 'COMPLETED';
