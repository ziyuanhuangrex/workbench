CREATE TABLE "file_versions" (
    "id" UUID NOT NULL,
    "fileAssetId" UUID NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "originalFilename" VARCHAR(255) NOT NULL,
    "extension" VARCHAR(32) NOT NULL,
    "mimeType" VARCHAR(128) NOT NULL,
    "size" BIGINT NOT NULL DEFAULT 0,
    "storageType" VARCHAR(32) NOT NULL,
    "storageKey" VARCHAR(512) NOT NULL,
    "checksum" VARCHAR(128),
    "changeLog" VARCHAR(1000),
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" VARCHAR(128) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "file_versions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "file_versions_storageKey_key" ON "file_versions"("storageKey");
CREATE UNIQUE INDEX "file_versions_fileAssetId_versionNumber_key" ON "file_versions"("fileAssetId", "versionNumber");
CREATE UNIQUE INDEX "file_versions_one_current_active_per_asset_idx"
    ON "file_versions"("fileAssetId")
    WHERE "isCurrent" = true AND "deletedAt" IS NULL;
CREATE INDEX "file_versions_fileAssetId_deletedAt_idx" ON "file_versions"("fileAssetId", "deletedAt");
CREATE INDEX "file_versions_fileAssetId_isCurrent_deletedAt_idx" ON "file_versions"("fileAssetId", "isCurrent", "deletedAt");
CREATE INDEX "file_versions_deletedAt_createdAt_idx" ON "file_versions"("deletedAt", "createdAt");

ALTER TABLE "file_versions"
    ADD CONSTRAINT "file_versions_fileAssetId_fkey"
    FOREIGN KEY ("fileAssetId")
    REFERENCES "file_assets"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
