-- Failed-login counters, shared by all serverless instances (src/lib/server/loginThrottle.ts)
CREATE TABLE "loginThrottle" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "loginThrottle_pkey" PRIMARY KEY ("key")
);

-- One account per username. Fails if production already has duplicates: check first with
--   SELECT "userLogin", count(*) FROM "userTable" GROUP BY 1 HAVING count(*) > 1;
CREATE UNIQUE INDEX "userTable_userLogin_key" ON "userTable"("userLogin");
