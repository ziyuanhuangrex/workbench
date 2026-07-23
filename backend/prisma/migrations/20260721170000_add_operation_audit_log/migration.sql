CREATE TABLE "operation_audits" (
  "id" UUID NOT NULL,
  "actorUserId" UUID,
  "action" VARCHAR(96) NOT NULL,
  "resourceType" VARCHAR(64) NOT NULL,
  "resourceId" VARCHAR(128),
  "result" VARCHAR(16) NOT NULL,
  "summary" VARCHAR(500) NOT NULL,
  "metadata" JSONB,
  "requestId" VARCHAR(128),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "operation_audits_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "operation_audits" ADD CONSTRAINT "operation_audits_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "operation_audits_createdAt_idx" ON "operation_audits"("createdAt");
CREATE INDEX "operation_audits_actorUserId_createdAt_idx" ON "operation_audits"("actorUserId", "createdAt");
CREATE INDEX "operation_audits_action_createdAt_idx" ON "operation_audits"("action", "createdAt");
CREATE INDEX "operation_audits_resourceType_resourceId_idx" ON "operation_audits"("resourceType", "resourceId");
CREATE INDEX "operation_audits_result_createdAt_idx" ON "operation_audits"("result", "createdAt");
