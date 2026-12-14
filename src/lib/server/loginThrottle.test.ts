import { describe, expect, it, vi } from 'vitest'
import {
  isOverLimit,
  MAX_FAILURES_PER_ACCOUNT,
  MAX_FAILURES_PER_ACCOUNT_IP,
  MAX_FAILURES_PER_IP,
  reserveAttempt,
  throttleKeys
} from './loginThrottle.js'

const keys = throttleKeys('203.0.113.9', 'student')

describe('login throttle', () => {
  it('keys attempts per IP + username, per IP and per username', () => {
    expect(keys).toEqual([
      { key: 'user:203.0.113.9:student', limit: MAX_FAILURES_PER_ACCOUNT_IP },
      { key: 'ip:203.0.113.9', limit: MAX_FAILURES_PER_IP },
      { key: 'acct:student', limit: MAX_FAILURES_PER_ACCOUNT }
    ])
    expect(throttleKeys('ip', 'x'.repeat(500))[0].key.length).toBeLessThan(120)
  })

  it('allows the attempt that reaches the limit and blocks the one after', () => {
    const at = [{ key: keys[0].key, count: MAX_FAILURES_PER_ACCOUNT_IP }]
    expect(isOverLimit(keys, at)).toBe(false)
    const past = [{ key: keys[0].key, count: MAX_FAILURES_PER_ACCOUNT_IP + 1 }]
    expect(isOverLimit(keys, past)).toBe(true)
  })

  it('blocks on the IP limit whatever the username', () => {
    const rows = [{ key: keys[1].key, count: MAX_FAILURES_PER_IP + 1 }]
    expect(isOverLimit(throttleKeys('203.0.113.9', 'other'), rows)).toBe(true)
  })

  it('blocks one username guessed from many addresses', () => {
    const rows = [{ key: 'acct:student', count: MAX_FAILURES_PER_ACCOUNT + 1 }]
    expect(isOverLimit(throttleKeys('198.51.100.1', 'student'), rows)).toBe(true)
  })

  it('handles bigint counts from the driver', () => {
    const rows = [{ key: keys[0].key, count: BigInt(MAX_FAILURES_PER_ACCOUNT_IP + 1) }]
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
})
