CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "externalId" VARCHAR(128),
  "username" VARCHAR(128) NOT NULL,
  "displayName" VARCHAR(128) NOT NULL,
  "email" VARCHAR(255),
  "phone" VARCHAR(32),
  "employeeNumber" VARCHAR(64),
  "departmentId" UUID,
  "userType" VARCHAR(32) NOT NULL DEFAULT 'INTERNAL',
  "status" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  "isSystem" BOOLEAN NOT NULL DEFAULT false,
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  "version" INTEGER NOT NULL DEFAULT 1,

  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_username_check" CHECK (length(trim("username")) > 0),
  CONSTRAINT "users_displayName_check" CHECK (length(trim("displayName")) > 0),
  CONSTRAINT "users_userType_check" CHECK ("userType" IN ('INTERNAL', 'EXTERNAL', 'SERVICE')),
  CONSTRAINT "users_status_check" CHECK ("status" IN ('ACTIVE', 'DISABLED', 'LOCKED')),
  CONSTRAINT "users_version_check" CHECK ("version" >= 1)
);

ALTER TABLE "users"
  ADD CONSTRAINT "users_departmentId_fkey"
  FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE UNIQUE INDEX "users_externalId_key" ON "users"("externalId");
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_employeeNumber_key" ON "users"("employeeNumber");

CREATE INDEX "users_departmentId_deletedAt_idx" ON "users"("departmentId", "deletedAt");
CREATE INDEX "users_deletedAt_status_idx" ON "users"("deletedAt", "status");
CREATE INDEX "users_deletedAt_userType_idx" ON "users"("deletedAt", "userType");
CREATE INDEX "users_deletedAt_createdAt_idx" ON "users"("deletedAt", "createdAt");
