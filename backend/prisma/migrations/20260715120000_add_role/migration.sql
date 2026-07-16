CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "description" VARCHAR(1000),
    "roleType" VARCHAR(32) NOT NULL DEFAULT 'CUSTOM',
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "roles"
    ADD CONSTRAINT "roles_roleType_check"
    CHECK ("roleType" IN ('SYSTEM', 'BUSINESS', 'CUSTOM'));

ALTER TABLE "roles"
    ADD CONSTRAINT "roles_system_role_consistency_check"
    CHECK (
        ("roleType" = 'SYSTEM' AND "isSystem" = true)
        OR
        ("roleType" <> 'SYSTEM' AND "isSystem" = false)
    );

ALTER TABLE "roles"
    ADD CONSTRAINT "roles_sortOrder_check"
    CHECK ("sortOrder" >= 0 AND "sortOrder" <= 1000000);

CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");
CREATE INDEX "roles_deletedAt_isEnabled_idx" ON "roles"("deletedAt", "isEnabled");
CREATE INDEX "roles_deletedAt_roleType_idx" ON "roles"("deletedAt", "roleType");
CREATE INDEX "roles_deletedAt_sortOrder_idx" ON "roles"("deletedAt", "sortOrder");
CREATE INDEX "roles_deletedAt_createdAt_idx" ON "roles"("deletedAt", "createdAt");
