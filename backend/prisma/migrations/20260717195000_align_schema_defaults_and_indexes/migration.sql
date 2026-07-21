-- AlterTable
ALTER TABLE "business_scenes" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "business_stages" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "knowledge_packages" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "material_types" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "permissions" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "products" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "role_permissions" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "roles" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "upload_sessions" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "user_roles" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "id" DROP DEFAULT;

-- RenameIndex
ALTER INDEX "user_roles_deleted_created_idx" RENAME TO "user_roles_deletedAt_createdAt_idx";

-- RenameIndex
ALTER INDEX "user_roles_deleted_expires_idx" RENAME TO "user_roles_deletedAt_expiresAt_idx";

-- RenameIndex
ALTER INDEX "user_roles_role_deleted_idx" RENAME TO "user_roles_roleId_deletedAt_idx";

-- RenameIndex
ALTER INDEX "user_roles_user_deleted_created_idx" RENAME TO "user_roles_userId_deletedAt_createdAt_idx";
