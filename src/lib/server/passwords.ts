// Passwords the app makes up for new accounts and admin resets. No SvelteKit imports.
import { randomInt } from 'node:crypto'

// letters and digits only (easy to type on a phone), without look-alikes that are easy to misread
// when the password is sent in a chat: 0/O/o, 1/l/I
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const LOWER = 'abcdefghijkmnpqrstuvwxyz'
const DIGITS = '23456789'
const ALPHABET = UPPER + LOWER + DIGITS

export const GENERATED_PASSWORD_LENGTH = 12

const hasAll = (p: string) =>
  [UPPER, LOWER, DIGITS].every((set) => [...p].some((c) => set.includes(c)))

/** A random password of upper- and lower-case letters and digits, with at least one of each. */
export const generatePassword = (length = GENERATED_PASSWORD_LENGTH): string => {
  if (length < 3) throw new Error('password too short to hold every character class')
  for (;;) {
    let p = ''
    for (let i = 0; i < length; i++) p += ALPHABET[randomInt(ALPHABET.length)]
    if (hasAll(p)) return p
  }
}
