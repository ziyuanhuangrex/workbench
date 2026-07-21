ALTER TABLE "favorites" ADD COLUMN "userId" UUID;
ALTER TABLE "recent_usages" ADD COLUMN "userId" UUID;

UPDATE "favorites" f
SET "userId" = u."id"
FROM "users" u
WHERE f."userKey" = u."id"::text
  AND f."userId" IS NULL;

UPDATE "recent_usages" r
SET "userId" = u."id"
FROM "users" u
WHERE r."userKey" = u."id"::text
  AND r."userId" IS NULL;

ALTER TABLE "favorites" ADD CONSTRAINT "favorites_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "recent_usages" ADD CONSTRAINT "recent_usages_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "favorites_userId_deletedAt_idx" ON "favorites"("userId", "deletedAt");
CREATE INDEX "recent_usages_userId_deletedAt_lastUsedAt_idx" ON "recent_usages"("userId", "deletedAt", "lastUsedAt");

CREATE UNIQUE INDEX "favorites_active_userId_package_unique_idx"
  ON "favorites"("userId", "knowledgePackageId")
  WHERE "deletedAt" IS NULL AND "userId" IS NOT NULL;
CREATE UNIQUE INDEX "recent_usages_active_userId_package_unique_idx"
  ON "recent_usages"("userId", "knowledgePackageId")
  WHERE "deletedAt" IS NULL AND "userId" IS NOT NULL;
