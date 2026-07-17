-- CreateTable
CREATE TABLE "upload_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "uploaderId" UUID NOT NULL,
    "originalFilename" VARCHAR(255) NOT NULL,
    "displayName" VARCHAR(160),
    "description" VARCHAR(1000),
    "extension" VARCHAR(32) NOT NULL,
    "mimeType" VARCHAR(128) NOT NULL,
    "expectedSize" INTEGER NOT NULL,
    "actualSize" INTEGER,
    "checksum" VARCHAR(128),
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "storageType" VARCHAR(32) NOT NULL,
    "storageKey" VARCHAR(512) NOT NULL,
    "fileAssetId" UUID,
    "fileVersionId" UUID,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "failureReason" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "upload_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "upload_sessions_storageKey_key" ON "upload_sessions"("storageKey");

-- CreateIndex
CREATE INDEX "upload_sessions_uploaderId_status_idx" ON "upload_sessions"("uploaderId", "status");

-- CreateIndex
CREATE INDEX "upload_sessions_status_expiresAt_idx" ON "upload_sessions"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "upload_sessions_fileAssetId_idx" ON "upload_sessions"("fileAssetId");
