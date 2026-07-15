CREATE TABLE "file_assets" (
    "id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "originalFilename" VARCHAR(255) NOT NULL,
    "extension" VARCHAR(32) NOT NULL,
    "mimeType" VARCHAR(120) NOT NULL,
    "size" INTEGER NOT NULL DEFAULT 0,
    "storageType" VARCHAR(32) NOT NULL,
    "storageKey" VARCHAR(500) NOT NULL,
    "checksum" VARCHAR(128),
    "status" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    "owner" VARCHAR(120) NOT NULL,
    "description" VARCHAR(1000),
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "file_assets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "file_assets_storageKey_key" ON "file_assets"("storageKey");
CREATE INDEX "file_assets_deletedAt_createdAt_idx" ON "file_assets"("deletedAt", "createdAt");
CREATE INDEX "file_assets_deletedAt_status_idx" ON "file_assets"("deletedAt", "status");
CREATE INDEX "file_assets_deletedAt_isEnabled_idx" ON "file_assets"("deletedAt", "isEnabled");
