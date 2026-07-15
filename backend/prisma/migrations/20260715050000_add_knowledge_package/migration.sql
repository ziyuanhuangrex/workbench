CREATE TABLE "knowledge_packages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" VARCHAR(1000),
    "owner" VARCHAR(120) NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "businessSceneId" UUID NOT NULL,
    "businessStageId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "materialTypeId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "knowledge_packages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "knowledge_packages_code_key" ON "knowledge_packages"("code");
CREATE INDEX "knowledge_packages_deletedAt_sortOrder_idx" ON "knowledge_packages"("deletedAt", "sortOrder");
CREATE INDEX "knowledge_packages_deletedAt_status_idx" ON "knowledge_packages"("deletedAt", "status");
CREATE INDEX "knowledge_packages_deletedAt_isEnabled_idx" ON "knowledge_packages"("deletedAt", "isEnabled");
CREATE INDEX "knowledge_packages_businessSceneId_deletedAt_idx" ON "knowledge_packages"("businessSceneId", "deletedAt");
CREATE INDEX "knowledge_packages_businessStageId_deletedAt_idx" ON "knowledge_packages"("businessStageId", "deletedAt");
CREATE INDEX "knowledge_packages_productId_deletedAt_idx" ON "knowledge_packages"("productId", "deletedAt");
CREATE INDEX "knowledge_packages_materialTypeId_deletedAt_idx" ON "knowledge_packages"("materialTypeId", "deletedAt");

ALTER TABLE "knowledge_packages"
  ADD CONSTRAINT "knowledge_packages_businessSceneId_fkey"
  FOREIGN KEY ("businessSceneId") REFERENCES "business_scenes"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "knowledge_packages"
  ADD CONSTRAINT "knowledge_packages_businessStageId_fkey"
  FOREIGN KEY ("businessStageId") REFERENCES "business_stages"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "knowledge_packages"
  ADD CONSTRAINT "knowledge_packages_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "products"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "knowledge_packages"
  ADD CONSTRAINT "knowledge_packages_materialTypeId_fkey"
  FOREIGN KEY ("materialTypeId") REFERENCES "material_types"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
