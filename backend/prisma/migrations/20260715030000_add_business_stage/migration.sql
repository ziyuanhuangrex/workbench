CREATE TABLE "business_stages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "business_stages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "business_stages_code_key" ON "business_stages"("code");
CREATE INDEX "business_stages_deletedAt_sortOrder_idx" ON "business_stages"("deletedAt", "sortOrder");
CREATE INDEX "business_stages_deletedAt_isEnabled_idx" ON "business_stages"("deletedAt", "isEnabled");
