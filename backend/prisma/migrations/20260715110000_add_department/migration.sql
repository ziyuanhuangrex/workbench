CREATE TABLE "departments" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "description" VARCHAR(1000),
    "parentId" UUID,
    "path" VARCHAR(2000) NOT NULL,
    "level" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "departments"
    ADD CONSTRAINT "departments_level_check"
    CHECK ("level" >= 1 AND "level" <= 10);

ALTER TABLE "departments"
    ADD CONSTRAINT "departments_sortOrder_check"
    CHECK ("sortOrder" >= 0 AND "sortOrder" <= 1000000);

CREATE UNIQUE INDEX "departments_code_key" ON "departments"("code");
CREATE INDEX "departments_parentId_deletedAt_sortOrder_idx" ON "departments"("parentId", "deletedAt", "sortOrder");
CREATE INDEX "departments_deletedAt_isEnabled_idx" ON "departments"("deletedAt", "isEnabled");
CREATE INDEX "departments_path_idx" ON "departments"("path");
CREATE INDEX "departments_deletedAt_createdAt_idx" ON "departments"("deletedAt", "createdAt");

ALTER TABLE "departments"
    ADD CONSTRAINT "departments_parentId_fkey"
    FOREIGN KEY ("parentId")
    REFERENCES "departments"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
