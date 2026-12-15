import { describe, expect, it } from 'vitest'
import { GENERATED_PASSWORD_LENGTH, generatePassword } from './passwords.js'

describe('generatePassword', () => {
  it('makes letters-and-digits passwords with upper, lower and a digit', () => {
    for (let i = 0; i < 500; i++) {
      const p = generatePassword()
      expect(p).toHaveLength(GENERATED_PASSWORD_LENGTH)
      expect(p).toMatch(/^[A-Za-z0-9]+$/)
      expect(p).toMatch(/[A-Z]/)
      expect(p).toMatch(/[a-z]/)
      expect(p).toMatch(/[0-9]/)
      expect(p).not.toMatch(/[0Oo1lI]/)
    }
  })

  it('does not repeat itself', () => {
    const seen = new Set(Array.from({ length: 1000 }, () => generatePassword()))
    expect(seen.size).toBe(1000)
  })
})
