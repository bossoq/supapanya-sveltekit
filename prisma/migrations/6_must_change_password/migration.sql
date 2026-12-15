-- Accounts created or reset by an admin get a generated password and must change it on first login
ALTER TABLE "userTable" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
