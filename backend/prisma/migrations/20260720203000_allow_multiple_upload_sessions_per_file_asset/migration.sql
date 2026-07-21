-- Stage 38C: a FileAsset can receive multiple completed upload sessions,
-- because each new upload session may create a distinct FileVersion.
DROP INDEX IF EXISTS "upload_sessions_completed_fileAssetId_unique_idx";
