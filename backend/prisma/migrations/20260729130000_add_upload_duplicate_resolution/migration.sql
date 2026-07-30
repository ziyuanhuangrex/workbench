ALTER TABLE "upload_sessions"
ADD COLUMN IF NOT EXISTS "duplicateResolution" VARCHAR(32);
