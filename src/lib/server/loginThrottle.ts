// Failed-login throttling kept in Postgres, so it holds across Vercel's serverless instances.
// Only failures are counted. The client is passed in so tests can use a throwaway database.

export const WINDOW_MS = 15 * 60 * 1000
export const MAX_FAILURES_PER_ACCOUNT = 5 // per IP + username
export const MAX_FAILURES_PER_IP = 30

export interface ThrottleKey {
  key: string
  limit: number
}

interface RawClient {
  $queryRaw<T = unknown>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>
  $executeRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<number>
}

export const throttleKeys = (ip: string, username: string): ThrottleKey[] => [
  { key: `user:${ip}:${username.slice(0, 100)}`, limit: MAX_FAILURES_PER_ACCOUNT },
  { key: `ip:${ip}`, limit: MAX_FAILURES_PER_IP }
]

export interface ThrottleRow {
  key: string
  count: number
  resetAt: Date
}

/** Whether any key is at its limit inside a window that has not ended yet. */
export const isBlocked = (keys: ThrottleKey[], rows: ThrottleRow[], now = Date.now()) =>
  keys.some(({ key, limit }) => {
    const row = rows.find((r) => r.key === key)
    return !!row && row.resetAt.getTime() > now && row.count >= limit
  })

export const checkThrottle = async (db: RawClient, keys: ThrottleKey[]) => {
  const names = keys.map((k) => k.key)
  const rows = await db.$queryRaw<ThrottleRow[]>`
    SELECT "key", "count", "resetAt" FROM "loginThrottle" WHERE "key" = ANY(${names})`
  return isBlocked(keys, rows)
}

/** Counts one failure against every key; a key whose window has ended starts again at 1. */
export const recordFailure = async (db: RawClient, keys: ThrottleKey[]) => {
  const resetAt = new Date(Date.now() + WINDOW_MS)
  for (const { key } of keys) {
    await db.$executeRaw`
      INSERT INTO "loginThrottle" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "loginThrottle"."resetAt" <= now() THEN 1
                       ELSE "loginThrottle"."count" + 1 END,
        "resetAt" = CASE WHEN "loginThrottle"."resetAt" <= now() THEN EXCLUDED."resetAt"
                         ELSE "loginThrottle"."resetAt" END`
  }
  // keep the table small; rows past their window carry no information
  await db.$executeRaw`DELETE FROM "loginThrottle" WHERE "resetAt" < now() - interval '1 day'`
}

/** A successful login clears the per-account counter (the per-IP one keeps running). */
export const clearAccount = async (db: RawClient, keys: ThrottleKey[]) => {
  const accountKey = keys[0].key
  await db.$executeRaw`DELETE FROM "loginThrottle" WHERE "key" = ${accountKey}`
}
