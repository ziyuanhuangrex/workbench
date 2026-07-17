CREATE TABLE "file_access_logs" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "fileAssetId" UUID NOT NULL,
  "fileVersionId" UUID NOT NULL,
  "action" VARCHAR(32) NOT NULL,
  "requestId" VARCHAR(128),
  "success" BOOLEAN NOT NULL DEFAULT true,
  "failureCode" VARCHAR(64),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "file_access_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "file_access_logs_userId_createdAt_idx" ON "file_access_logs"("userId", "createdAt");
CREATE INDEX "file_access_logs_fileAssetId_createdAt_idx" ON "file_access_logs"("fileAssetId", "createdAt");
CREATE INDEX "file_access_logs_fileVersionId_createdAt_idx" ON "file_access_logs"("fileVersionId", "createdAt");
CREATE INDEX "file_access_logs_action_createdAt_idx" ON "file_access_logs"("action", "createdAt");

ALTER TABLE "file_access_logs"
  ADD CONSTRAINT "file_access_logs_fileAssetId_fkey"
  FOREIGN KEY ("fileAssetId") REFERENCES "file_assets"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "file_access_logs"
  ADD CONSTRAINT "file_access_logs_fileVersionId_fkey"
  FOREIGN KEY ("fileVersionId") REFERENCES "file_versions"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
