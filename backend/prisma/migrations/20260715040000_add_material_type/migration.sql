CREATE TABLE "material_types" (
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

    CONSTRAINT "material_types_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "material_types_code_key" ON "material_types"("code");
CREATE INDEX "material_types_deletedAt_sortOrder_idx" ON "material_types"("deletedAt", "sortOrder");
CREATE INDEX "material_types_deletedAt_isEnabled_idx" ON "material_types"("deletedAt", "isEnabled");
