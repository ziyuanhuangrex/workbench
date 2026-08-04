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
DO $$
BEGIN
  IF to_regclass('public.upload_sessions') IS NOT NULL THEN
    ALTER TABLE "upload_sessions" ALTER COLUMN "id" DROP DEFAULT;
  END IF;
END
$$;

-- AlterTable
ALTER TABLE "user_roles" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "id" DROP DEFAULT;

-- The following index renames are owned by the subsequent
-- 20260717195000_align_schema_defaults_and_indexes migration. Keeping them
-- here would make a clean replay rename the indexes twice, while existing
-- databases may have applied this migration after that alignment migration.
