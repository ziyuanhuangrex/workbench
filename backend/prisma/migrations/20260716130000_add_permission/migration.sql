CREATE TABLE "permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(128) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "description" VARCHAR(1000),
    "module" VARCHAR(64) NOT NULL,
    "action" VARCHAR(64) NOT NULL,
    "scope" VARCHAR(32) NOT NULL DEFAULT 'GLOBAL',
    "permissionType" VARCHAR(32) NOT NULL DEFAULT 'API',
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "permissions"
    ADD CONSTRAINT "permissions_code_format_check"
    CHECK ("code" ~ '^[a-z0-9_-]+:[a-z0-9_-]+$');

ALTER TABLE "permissions"
    ADD CONSTRAINT "permissions_module_format_check"
    CHECK ("module" ~ '^[a-z0-9_-]+$');

ALTER TABLE "permissions"
    ADD CONSTRAINT "permissions_action_format_check"
    CHECK ("action" ~ '^[a-z0-9_-]+$');

ALTER TABLE "permissions"
    ADD CONSTRAINT "permissions_scope_check"
    CHECK ("scope" IN ('GLOBAL', 'DEPARTMENT', 'SELF', 'RESOURCE'));

ALTER TABLE "permissions"
    ADD CONSTRAINT "permissions_permissionType_check"
    CHECK ("permissionType" IN ('API', 'MENU', 'BUTTON', 'DATA'));

ALTER TABLE "permissions"
    ADD CONSTRAINT "permissions_sortOrder_check"
    CHECK ("sortOrder" >= 0 AND "sortOrder" <= 1000000);

CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");
CREATE UNIQUE INDEX "permissions_module_action_key" ON "permissions"("module", "action");
CREATE INDEX "permissions_deletedAt_module_idx" ON "permissions"("deletedAt", "module");
CREATE INDEX "permissions_deletedAt_permissionType_idx" ON "permissions"("deletedAt", "permissionType");
CREATE INDEX "permissions_deletedAt_scope_idx" ON "permissions"("deletedAt", "scope");
CREATE INDEX "permissions_deletedAt_isEnabled_idx" ON "permissions"("deletedAt", "isEnabled");
CREATE INDEX "permissions_deletedAt_sortOrder_idx" ON "permissions"("deletedAt", "sortOrder");
