CREATE TABLE "role_permissions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "roleId" UUID NOT NULL,
  "permissionId" UUID NOT NULL,
  "grantedBy" VARCHAR(128) NOT NULL,
  "note" VARCHAR(1000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  "version" INTEGER NOT NULL DEFAULT 1,

  CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "role_permissions_version_check" CHECK ("version" >= 1),
  CONSTRAINT "role_permissions_grantedBy_check" CHECK (length(trim("grantedBy")) > 0)
);

ALTER TABLE "role_permissions"
  ADD CONSTRAINT "role_permissions_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "role_permissions"
  ADD CONSTRAINT "role_permissions_permissionId_fkey"
  FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "role_permissions_active_role_permission_unique_idx"
ON "role_permissions"("roleId", "permissionId")
WHERE "deletedAt" IS NULL;

CREATE INDEX "role_permissions_roleId_deletedAt_idx"
ON "role_permissions"("roleId", "deletedAt");

CREATE INDEX "role_permissions_permissionId_deletedAt_idx"
ON "role_permissions"("permissionId", "deletedAt");

CREATE INDEX "role_permissions_deletedAt_createdAt_idx"
ON "role_permissions"("deletedAt", "createdAt");
