import { describe, expect, it } from 'vitest'
import {
  isBlocked,
  MAX_FAILURES_PER_ACCOUNT,
  MAX_FAILURES_PER_IP,
  throttleKeys
} from './loginThrottle.js'

const now = Date.UTC(2026, 11, 14)
const later = new Date(now + 60_000)
const earlier = new Date(now - 60_000)
const keys = throttleKeys('203.0.113.9', 'student')

describe('login throttle', () => {
  it('keys failures per IP + username and per IP', () => {
    expect(keys).toEqual([
      { key: 'user:203.0.113.9:student', limit: MAX_FAILURES_PER_ACCOUNT },
      { key: 'ip:203.0.113.9', limit: MAX_FAILURES_PER_IP }
    ])
    expect(throttleKeys('ip', 'x'.repeat(500))[0].key.length).toBeLessThan(120)
  })

  it('blocks at the account limit inside the window', () => {
    const rows = [{ key: keys[0].key, count: MAX_FAILURES_PER_ACCOUNT, resetAt: later }]
    expect(isBlocked(keys, rows, now)).toBe(true)
    rows[0].count = MAX_FAILURES_PER_ACCOUNT - 1
    expect(isBlocked(keys, rows, now)).toBe(false)
  })

  it('blocks at the IP limit whatever the username', () => {
    const rows = [{ key: keys[1].key, count: MAX_FAILURES_PER_IP, resetAt: later }]
    expect(isBlocked(throttleKeys('203.0.113.9', 'other'), rows, now)).toBe(true)
  })

  it('ignores counters whose window has ended', () => {
    const rows = [{ key: keys[0].key, count: 99, resetAt: earlier }]
    expect(isBlocked(keys, rows, now)).toBe(false)
  })
})
