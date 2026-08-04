-- Additive product metadata required to preserve IPS/category semantics.
ALTER TABLE "products"
  ADD COLUMN "ipsId" VARCHAR(16) NOT NULL DEFAULT 'saas',
  ADD COLUMN "owner" VARCHAR(120),
  ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "products"
SET "ipsId" = CASE
  WHEN "category" ILIKE '%云%' OR "category" ILIKE '%iaas%' THEN 'iaas'
  WHEN "category" ILIKE '%ai%' OR "category" ILIKE '%大模型%' OR "category" ILIKE '%paas%' THEN 'paas'
  ELSE 'saas'
END;

CREATE INDEX "products_ipsId_category_deletedAt_idx"
  ON "products"("ipsId", "category", "deletedAt");
