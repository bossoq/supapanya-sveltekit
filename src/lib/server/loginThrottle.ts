// Failed-login throttling kept in Postgres, so it holds across Vercel's serverless instances.
//
// Each attempt is counted before the password is checked, in one atomic upsert per key, so a burst
// of parallel requests can't all read the counter before any failure is recorded. A successful
// login gives its attempt back, so in effect only failures count. The client is passed in so the
// logic can run against a throwaway database.

export const WINDOW_MS = 15 * 60 * 1000
const CLEANUP_CHANCE = 0.05
export const MAX_FAILURES_PER_ACCOUNT_IP = 5 // per IP + username
export const MAX_FAILURES_PER_IP = 30
// one username guessed from many addresses; looser, so a stranger can't easily lock a student out
export const MAX_FAILURES_PER_ACCOUNT = 50

export interface ThrottleKey {
  key: string
  limit: number
  /** deleted, rather than given back one attempt, after a success */
  clearOnSuccess?: boolean
}

interface RawClient {
  $queryRaw<T = unknown>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>
  $executeRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<number>
}

export const throttleKeys = (ip: string, username: string): ThrottleKey[] => {
  const name = username.slice(0, 100)
  // checked in this order, and an attempt stops counting at the first key over its limit: one
  // address that is already blocked can't keep running up the username's own counter (which would
  // lock that account for everyone) or fill the table with rows for made-up usernames
  return [
    { key: `ip:${ip}`, limit: MAX_FAILURES_PER_IP },
    { key: `user:${ip}:${name}`, limit: MAX_FAILURES_PER_ACCOUNT_IP, clearOnSuccess: true },
    { key: `acct:${name}`, limit: MAX_FAILURES_PER_ACCOUNT }
  ]
}

export interface CountRow {
  key: string
  count: number
}

/** Blocked when any key has gone past its limit, counting the attempt being made. */
export const isOverLimit = (keys: ThrottleKey[], rows: CountRow[]) =>
  keys.some(({ key, limit }) => {
    const row = rows.find((r) => r.key === key)
    return !!row && Number(row.count) > limit
  })

/**
 * Counts this attempt against each key in turn (a key whose window has ended starts again at 1)
 * and says whether it may go ahead. Counting stops at the first key over its limit, so a refused
 * attempt never reaches the keys after it. If the table can't be reached, attempts are not
 * blocked: a broken throttle must not lock everybody out.
 */
export const reserveAttempt = async (db: RawClient, keys: ThrottleKey[]) => {
  try {
    let allowed = true
    for (const throttle of keys) {
      const [row] = await db.$queryRaw<CountRow[]>`
        INSERT INTO "loginThrottle" ("key", "count", "resetAt")
        VALUES (${throttle.key}, 1, now() + ${WINDOW_MS / 1000} * interval '1 second')
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN "loginThrottle"."resetAt" <= now() THEN 1
                         ELSE "loginThrottle"."count" + 1 END,
          "resetAt" = CASE WHEN "loginThrottle"."resetAt" <= now() THEN EXCLUDED."resetAt"
                           ELSE "loginThrottle"."resetAt" END
        RETURNING "key", "count"`
      if (row && isOverLimit([throttle], [row])) {
        allowed = false
        break
      }
    }
    // keep the table small; rows long past their window carry no information. A sweep on about
    // one attempt in 20 is plenty, and spares every login a full-table DELETE (resetAt has no index)
    if (Math.random() < CLEANUP_CHANCE) {
      await db.$executeRaw`DELETE FROM "loginThrottle" WHERE "resetAt" < now() - interval '1 day'`
    }
    return { allowed }
  } catch (e) {
    console.error('login throttle unavailable, not limiting this attempt', e)
    return { allowed: true }
  }
}

/**
 * After a success (only called for an allowed attempt, which counted against every key): clear the
 * keys marked clearOnSuccess and give the attempt back on the others.
 */
export const releaseAttempt = async (db: RawClient, keys: ThrottleKey[]) => {
  try {
    const cleared = keys.filter((k) => k.clearOnSuccess).map((k) => k.key)
    const others = keys.filter((k) => !k.clearOnSuccess).map((k) => k.key)
    if (cleared.length) {
      await db.$executeRaw`DELETE FROM "loginThrottle" WHERE "key" = ANY(${cleared})`
    }
    if (others.length) {
      await db.$executeRaw`
        UPDATE "loginThrottle" SET "count" = GREATEST("count" - 1, 0) WHERE "key" = ANY(${others})`
    }
  } catch (e) {
    console.error('login throttle unavailable', e)
  }
}
