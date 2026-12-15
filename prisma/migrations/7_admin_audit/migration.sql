-- Log of admin actions on accounts (/register, /users)
-- CreateTable
CREATE TABLE "adminAudit" (
    "id" BIGSERIAL NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" BIGINT NOT NULL,
    "targetId" BIGINT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "adminAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "adminAudit_createdAt_idx" ON "adminAudit"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "adminAudit_targetId_idx" ON "adminAudit"("targetId");

-- AddForeignKey
ALTER TABLE "adminAudit" ADD CONSTRAINT "adminAudit_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "userTable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adminAudit" ADD CONSTRAINT "adminAudit_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "userTable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Like the other app tables: row-level security on (the app's role bypasses it), and no access for
-- Supabase's Data API roles. They exist only on Supabase, so check before revoking.
ALTER TABLE "adminAudit" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "adminAudit" FROM anon;
    REVOKE ALL ON SEQUENCE "adminAudit_id_seq" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "adminAudit" FROM authenticated;
    REVOKE ALL ON SEQUENCE "adminAudit_id_seq" FROM authenticated;
  END IF;
END $$;
