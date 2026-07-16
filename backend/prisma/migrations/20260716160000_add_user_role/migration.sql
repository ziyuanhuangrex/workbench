CREATE TABLE "user_roles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "roleId" UUID NOT NULL,
  "assignedBy" VARCHAR(128) NOT NULL,
  "note" VARCHAR(1000),
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  "version" INTEGER NOT NULL DEFAULT 1,

  CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "user_roles"
  ADD CONSTRAINT "user_roles_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "user_roles"
  ADD CONSTRAINT "user_roles_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "roles"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "user_roles_active_user_role_unique_idx"
  ON "user_roles"("userId", "roleId")
  WHERE "deletedAt" IS NULL;

CREATE INDEX "user_roles_user_deleted_created_idx"
  ON "user_roles"("userId", "deletedAt", "createdAt");

CREATE INDEX "user_roles_role_deleted_idx"
  ON "user_roles"("roleId", "deletedAt");

CREATE INDEX "user_roles_deleted_expires_idx"
  ON "user_roles"("deletedAt", "expiresAt");

CREATE INDEX "user_roles_deleted_created_idx"
  ON "user_roles"("deletedAt", "createdAt");

ALTER TABLE "user_roles"
  ADD CONSTRAINT "user_roles_assignedBy_not_blank_chk"
  CHECK (length(btrim("assignedBy")) > 0);

ALTER TABLE "user_roles"
  ADD CONSTRAINT "user_roles_version_positive_chk"
  CHECK ("version" >= 1);
