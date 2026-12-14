-- Make the migration history describe production as it really is (videoProcess was changed by
-- hand there). Production already has this: it was marked applied with `prisma migrate resolve`,
-- not run. It only does anything on a database built from these migrations.
ALTER TABLE "videoProcess" ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(6),
ALTER COLUMN "participants" SET DEFAULT '[]',
ALTER COLUMN "className" SET DEFAULT 'ห้องเรียน';
