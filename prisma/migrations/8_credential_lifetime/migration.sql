-- Generated passwords expire 7 days after they are issued; "sign out other devices" bumps
-- sessionVersion (src/lib/server/session.ts)
ALTER TABLE "userTable" ADD COLUMN "passwordIssuedAt" TIMESTAMPTZ(6),
ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- accounts already waiting on a generated password get 7 days from now; the issue time of those
-- passwords was never stored
UPDATE "userTable" SET "passwordIssuedAt" = now() WHERE "mustChangePassword";
