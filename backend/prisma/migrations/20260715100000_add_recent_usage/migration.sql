CREATE TABLE "recent_usages" (
    "id" UUID NOT NULL,
    "userKey" VARCHAR(128) NOT NULL,
    "knowledgePackageId" UUID NOT NULL,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "useCount" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "recent_usages_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "recent_usages"
    ADD CONSTRAINT "recent_usages_useCount_check"
    CHECK ("useCount" >= 1);

CREATE UNIQUE INDEX "recent_usages_active_user_package_unique_idx"
    ON "recent_usages"("userKey", "knowledgePackageId")
    WHERE "deletedAt" IS NULL;
CREATE INDEX "recent_usages_userKey_deletedAt_lastUsedAt_idx"
    ON "recent_usages"("userKey", "deletedAt", "lastUsedAt");
CREATE INDEX "recent_usages_knowledgePackageId_deletedAt_idx"
    ON "recent_usages"("knowledgePackageId", "deletedAt");
CREATE INDEX "recent_usages_deletedAt_lastUsedAt_idx"
    ON "recent_usages"("deletedAt", "lastUsedAt");

ALTER TABLE "recent_usages"
    ADD CONSTRAINT "recent_usages_knowledgePackageId_fkey"
    FOREIGN KEY ("knowledgePackageId")
    REFERENCES "knowledge_packages"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
