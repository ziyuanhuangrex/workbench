CREATE TABLE "favorites" (
    "id" UUID NOT NULL,
    "userKey" VARCHAR(128) NOT NULL,
    "knowledgePackageId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "favorites_active_user_package_unique_idx"
    ON "favorites"("userKey", "knowledgePackageId")
    WHERE "deletedAt" IS NULL;
CREATE INDEX "favorites_userKey_deletedAt_idx"
    ON "favorites"("userKey", "deletedAt");
CREATE INDEX "favorites_knowledgePackageId_deletedAt_idx"
    ON "favorites"("knowledgePackageId", "deletedAt");
CREATE INDEX "favorites_deletedAt_createdAt_idx"
    ON "favorites"("deletedAt", "createdAt");

ALTER TABLE "favorites"
    ADD CONSTRAINT "favorites_knowledgePackageId_fkey"
    FOREIGN KEY ("knowledgePackageId")
    REFERENCES "knowledge_packages"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
