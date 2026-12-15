import { describe, expect, it } from 'vitest'
import { jwtSecret, MIN_JWT_SECRET_LENGTH } from './envRules.js'

describe('jwtSecret', () => {
  it('rejects a missing, empty or short secret', () => {
    expect(() => jwtSecret(undefined)).toThrow(/at least 32/)
    expect(() => jwtSecret('')).toThrow()
    expect(() => jwtSecret('x'.repeat(MIN_JWT_SECRET_LENGTH - 1))).toThrow()
  })

  it('accepts a long enough secret unchanged', () => {
    const s = 'x'.repeat(MIN_JWT_SECRET_LENGTH)
    expect(jwtSecret(s)).toBe(s)
  })
})
