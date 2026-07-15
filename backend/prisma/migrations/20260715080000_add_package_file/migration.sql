CREATE TABLE "package_files" (
    "id" UUID NOT NULL,
    "knowledgePackageId" UUID NOT NULL,
    "fileAssetId" UUID NOT NULL,
    "displayName" VARCHAR(255),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "note" VARCHAR(1000),
    "createdBy" VARCHAR(128) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "package_files_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "package_files_active_package_asset_unique_idx"
    ON "package_files"("knowledgePackageId", "fileAssetId")
    WHERE "deletedAt" IS NULL;
CREATE INDEX "package_files_knowledgePackageId_deletedAt_sortOrder_idx"
    ON "package_files"("knowledgePackageId", "deletedAt", "sortOrder");
CREATE INDEX "package_files_fileAssetId_deletedAt_idx"
    ON "package_files"("fileAssetId", "deletedAt");
CREATE INDEX "package_files_deletedAt_createdAt_idx"
    ON "package_files"("deletedAt", "createdAt");

ALTER TABLE "package_files"
    ADD CONSTRAINT "package_files_knowledgePackageId_fkey"
    FOREIGN KEY ("knowledgePackageId")
    REFERENCES "knowledge_packages"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;

ALTER TABLE "package_files"
    ADD CONSTRAINT "package_files_fileAssetId_fkey"
    FOREIGN KEY ("fileAssetId")
    REFERENCES "file_assets"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
