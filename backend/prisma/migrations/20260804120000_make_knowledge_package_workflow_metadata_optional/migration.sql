-- Stage 63H: workflow metadata is optional; existing values and foreign keys remain intact.
ALTER TABLE "knowledge_packages"
  ALTER COLUMN "businessStageId" DROP NOT NULL,
  ALTER COLUMN "materialTypeId" DROP NOT NULL;
