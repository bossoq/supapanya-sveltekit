-- A NULL allowAll was hidden from students but shown (and saved) as "open to all" by the admin
-- page. Treat it as restricted, as 1_add_video_access_table did, then forbid it. New rows default
-- to restricted too.
UPDATE "videoTable" SET "allowAll" = false WHERE "allowAll" IS NULL;

ALTER TABLE "videoTable" ALTER COLUMN "allowAll" SET NOT NULL,
  ALTER COLUMN "allowAll" SET DEFAULT false;
