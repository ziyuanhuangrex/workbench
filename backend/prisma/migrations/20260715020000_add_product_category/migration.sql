ALTER TABLE "products" ADD COLUMN "category" VARCHAR(64) NOT NULL DEFAULT 'uncategorized';

ALTER TABLE "products" ALTER COLUMN "category" DROP DEFAULT;

CREATE INDEX "products_category_deletedAt_idx" ON "products"("category", "deletedAt");
