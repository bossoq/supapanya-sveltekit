import 'dotenv/config'
import type { PrismaConfig } from 'prisma'
import { env } from 'prisma/config'

export default {
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts'
  },
  datasource: {
    // The CLI (migrate, db pull) needs a session connection: DIRECT_URL (port 5432). The app's
    // DATABASE_URL is the transaction pooler (6543), which can't hold migrate's advisory lock.
    url: process.env.DIRECT_URL || env('DATABASE_URL')
  }
} satisfies PrismaConfig
