import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { DATABASE_URL } from '$app/env/private'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

function createPrismaClient() {
  // DATABASE_URL is Supabase's transaction pooler (port 6543), which holds the real connections.
  // Each function instance keeps a few of its own: a capped pool so many warm instances can't use
  // up the pooler's client slots, and a connect timeout so a saturated pooler fails the request
  // quickly instead of hanging until the function times out. A query that hangs after connecting
  // is cut off too (client side; the transaction pooler doesn't take session settings such as
  // statement_timeout), so it can't hold one of the five connections until the function dies.
  const adapter = new PrismaPg({
    connectionString: DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5_000,
    query_timeout: 10_000,
    idleTimeoutMillis: 10_000
  })
  return new PrismaClient({ adapter })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
