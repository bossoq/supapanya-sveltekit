import { describe, expect, it, vi } from 'vitest'
import {
  isOverLimit,
  MAX_FAILURES_PER_ACCOUNT,
  MAX_FAILURES_PER_ACCOUNT_IP,
  MAX_FAILURES_PER_IP,
  releaseAttempt,
  reserveAttempt,
  throttleKeys
} from './loginThrottle.js'

const keys = throttleKeys('203.0.113.9', 'student')

describe('login throttle', () => {
  it('keys attempts per IP, per IP + username and per username, in that order', () => {
    expect(keys).toEqual([
      { key: 'ip:203.0.113.9', limit: MAX_FAILURES_PER_IP },
      {
        key: 'user:203.0.113.9:student',
        limit: MAX_FAILURES_PER_ACCOUNT_IP,
        clearOnSuccess: true
      },
      { key: 'acct:student', limit: MAX_FAILURES_PER_ACCOUNT }
    ])
    expect(throttleKeys('ip', 'x'.repeat(500))[1].key.length).toBeLessThan(120)
  })

  it('allows the attempt that reaches the limit and blocks the one after', () => {
    const at = [{ key: keys[1].key, count: MAX_FAILURES_PER_ACCOUNT_IP }]
    expect(isOverLimit(keys, at)).toBe(false)
    const past = [{ key: keys[1].key, count: MAX_FAILURES_PER_ACCOUNT_IP + 1 }]
    expect(isOverLimit(keys, past)).toBe(true)
  })

  it('blocks on the IP limit whatever the username', () => {
    const rows = [{ key: keys[0].key, count: MAX_FAILURES_PER_IP + 1 }]
    expect(isOverLimit(throttleKeys('203.0.113.9', 'other'), rows)).toBe(true)
  })

  it('blocks one username guessed from many addresses', () => {
    const rows = [{ key: 'acct:student', count: MAX_FAILURES_PER_ACCOUNT + 1 }]
    expect(isOverLimit(throttleKeys('198.51.100.1', 'student'), rows)).toBe(true)
  })

  it('handles bigint counts from the driver', () => {
    const rows = [{ key: keys[1].key, count: BigInt(MAX_FAILURES_PER_ACCOUNT_IP + 1) }]
    expect(isOverLimit(keys, rows as never)).toBe(true)
  })

  it('does not block logins when the table is unavailable', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = {
      $queryRaw: () => Promise.reject(new Error('relation "loginThrottle" does not exist')),
      $executeRaw: () => Promise.reject(new Error('nope'))
    }
    expect(await reserveAttempt(db as never, keys)).toEqual({ allowed: true })
    error.mockRestore()
  })

  // the table in memory, enough of it for these SQL statements (windows never expire here)
  const memoryDb = () => {
    const counts = new Map<string, number>()
    return {
      counts,
      $queryRaw: (_: TemplateStringsArray, key: string) => {
        counts.set(key, (counts.get(key) ?? 0) + 1)
        return Promise.resolve([{ key, count: counts.get(key) }])
      },
      $executeRaw: (sql: TemplateStringsArray, names?: string[]) => {
        const text = sql.join('?')
        if (text.startsWith('DELETE FROM "loginThrottle" WHERE "key"')) {
          for (const k of names ?? []) counts.delete(k)
        } else if (text.includes('UPDATE')) {
          for (const k of names ?? []) counts.set(k, Math.max((counts.get(k) ?? 0) - 1, 0))
        }
        return Promise.resolve(0)
      }
    }
  }

  it('does not let one address lock a username out for everyone', async () => {
    const db = memoryDb()
    const attacker = throttleKeys('198.51.100.7', 'admin')
    const results = []
    for (let i = 0; i < 200; i++)
      results.push((await reserveAttempt(db as never, attacker)).allowed)
    expect(results.filter(Boolean)).toHaveLength(MAX_FAILURES_PER_ACCOUNT_IP)
    // refused attempts stop at the per-address key and never reach the username's counter
    expect(db.counts.get('acct:admin')).toBe(MAX_FAILURES_PER_ACCOUNT_IP)
    const owner = throttleKeys('203.0.113.50', 'admin')
    expect((await reserveAttempt(db as never, owner)).allowed).toBe(true)
  })

  it('stops counting at the IP limit, so made-up usernames add no rows', async () => {
    const db = memoryDb()
    for (let i = 0; i < 100; i++)
      await reserveAttempt(db as never, throttleKeys('192.0.2.1', `u${i}`))
    const perUser = [...db.counts.keys()].filter((k) => k.startsWith('user:'))
    expect(perUser).toHaveLength(MAX_FAILURES_PER_IP)
    expect(db.counts.get('ip:192.0.2.1')).toBe(100)
  })

  it('clears the address + username counter and gives the attempt back on success', async () => {
    const db = memoryDb()
    for (let i = 0; i < 3; i++) await reserveAttempt(db as never, keys)
    await releaseAttempt(db as never, keys)
    expect(db.counts.has('user:203.0.113.9:student')).toBe(false)
    expect(db.counts.get('ip:203.0.113.9')).toBe(2)
    expect(db.counts.get('acct:student')).toBe(2)
  })
})
