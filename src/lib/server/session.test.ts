import { describe, expect, it } from 'vitest'
import { SignJWT } from 'jose'
import {
  needsRefresh,
  parseMeta,
  passwordVersion,
  safeRedirect,
  SESSION_MAX_AGE_SECONDS,
  SESSION_TTL_SECONDS,
  TEMP_PASSWORD_TTL_MS,
  temporaryPasswordExpired,
  sessionUser,
  signSession,
  verifySession
} from './session.js'

const secret = new TextEncoder().encode('test-secret-0123456789abcdef0123456789')
const now = Date.UTC(2026, 11, 14, 12, 0, 0)
const hash = '$2b$10$abcdefghijklmnopqrstuuJ9C2y2v0x8b3sB1f9aXl0zv8n1QeG2'
const row = {
  id: 7n,
  userLogin: 'student',
  displayName: 'Student',
  meta: { isAdmin: false, role: 'user', live: true },
  mustChangePassword: false,
  passwordIssuedAt: null,
  sessionVersion: 0,
  authorised: true,
  userPassword: hash
}
const DAY = 24 * 60 * 60 * 1000

describe('session tokens', () => {
  it('round-trips uid and password version with a 7-day expiry', async () => {
    const token = await signSession(secret, 7, passwordVersion(hash), { now })
    const claims = await verifySession(secret, token, now + 1000)
    expect(claims).toMatchObject({ uid: 7, pv: passwordVersion(hash) })
    expect(claims!.exp - claims!.iat).toBe(SESSION_TTL_SECONDS)
  })

  it('rejects expired, tampered and foreign tokens', async () => {
    const token = await signSession(secret, 7, 'pv', { now })
    expect(await verifySession(secret, token, now + (SESSION_TTL_SECONDS + 1) * 1000)).toBeNull()
    const [h, p, s] = token.split('.')
    const forged = Buffer.from(JSON.stringify({ uid: 1, pv: 'pv', iat: 1, exp: 9e9 })).toString(
      'base64url'
    )
    expect(await verifySession(secret, `${h}.${forged}.${s}`, now)).toBeNull()
    expect(await verifySession(new TextEncoder().encode('other'), token, now)).toBeNull()
    expect(await verifySession(secret, `${h}.${p}`, now)).toBeNull()
    expect(await verifySession(secret, 'garbage', now)).toBeNull()
  })

  it('rejects tokens without exp (the old, never-expiring format)', async () => {
    const legacy = await new SignJWT({ id: 7, userLogin: 'student', meta: {} })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .sign(secret)
    expect(await verifySession(secret, legacy, now)).toBeNull()
  })

  it('rejects tokens whose uid is not a positive integer', async () => {
    const bad = await new SignJWT({ uid: '7', pv: 'pv' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(secret)
    expect(await verifySession(secret, bad)).toBeNull()
  })

  it('records the login time and keeps it through renewals', async () => {
    const first = (await verifySession(secret, await signSession(secret, 7, 'pv', { now }), now))!
    expect(first.at).toBe(first.iat)
    const later = now + 5 * DAY
    const renewed = (await verifySession(
      secret,
      await signSession(secret, 7, 'pv', { at: first.at, now: later }),
      later
    ))!
    expect(renewed.at).toBe(first.at)
    expect(renewed.iat).toBeGreaterThan(first.iat)
  })

  it('ends a session 30 days after login however often it is renewed', async () => {
    const at = Math.floor(now / 1000)
    // renewed on day 27: the token runs to day 30, not day 34
    const day27 = now + 27 * DAY
    const claims = (await verifySession(
      secret,
      await signSession(secret, 7, 'pv', { at, now: day27 }),
      day27
    ))!
    expect(claims.exp).toBe(at + SESSION_MAX_AGE_SECONDS)
    expect(needsRefresh(claims, now + 29 * DAY)).toBe(false)
    expect(
      await verifySession(
        secret,
        await signSession(secret, 7, 'pv', { at, now: day27 }),
        now + 31 * DAY
      )
    ).toBeNull()
  })

  it('caps tokens from before the login time was recorded at 30 days from their issue', async () => {
    const old = await new SignJWT({ uid: 7, pv: 'pv' })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuedAt(Math.floor(now / 1000))
      .setExpirationTime(Math.floor(now / 1000) + SESSION_TTL_SECONDS)
      .sign(secret)
    expect((await verifySession(secret, old, now + DAY))!.at).toBe(Math.floor(now / 1000))
  })

  it('rejects a login time after the issue time', async () => {
    const bad = await new SignJWT({ uid: 7, pv: 'pv', at: Math.floor(now / 1000) + 60 })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuedAt(Math.floor(now / 1000))
      .setExpirationTime('1h')
      .sign(secret)
    expect(await verifySession(secret, bad, now)).toBeNull()
  })

  it('refreshes once less than half the lifetime is left', async () => {
    const token = await signSession(secret, 7, 'pv', { now })
    const claims = (await verifySession(secret, token, now))!
    const half = (SESSION_TTL_SECONDS / 2) * 1000
    expect(needsRefresh(claims, now + half - 60_000)).toBe(false)
    expect(needsRefresh(claims, now + half + 60_000)).toBe(true)
  })
})

describe('sessionUser', () => {
  const claims = { uid: 7, pv: passwordVersion(hash), at: 0, iat: 0, exp: 0 }

  it('builds the user from the database row', () => {
    expect(sessionUser(claims, row)).toEqual({
      id: 7,
      userLogin: 'student',
      displayName: 'Student',
      meta: { isAdmin: false, role: 'user', live: true },
      mustChangePassword: false,
      temporaryPassword: false
    })
  })

  it('rejects missing, deactivated and re-passworded accounts', () => {
    expect(sessionUser(claims, null)).toBeNull()
    expect(sessionUser(claims, { ...row, authorised: false })).toBeNull()
    expect(sessionUser(claims, { ...row, userPassword: hash + 'x' })).toBeNull()
    expect(sessionUser(claims, { ...row, id: 8n })).toBeNull()
  })

  it("tells a generated password from a forced change of the user's own password", () => {
    const own = sessionUser(claims, { ...row, mustChangePassword: true }, now)!
    expect([own.mustChangePassword, own.temporaryPassword]).toEqual([true, false])
    const issued = { ...row, mustChangePassword: true, passwordIssuedAt: new Date(now - DAY) }
    expect(sessionUser(claims, issued, now)!.temporaryPassword).toBe(true)
  })

  it('ends sessions signed before "sign out other devices"', () => {
    expect(sessionUser(claims, { ...row, sessionVersion: 1 })).toBeNull()
    const v1 = { ...claims, pv: passwordVersion(hash, 1) }
    expect(sessionUser(v1, { ...row, sessionVersion: 1 })).not.toBeNull()
  })

  it('ends the session of a user whose generated password expired unchanged', () => {
    const flagged = { ...row, mustChangePassword: true, passwordIssuedAt: new Date(now - 8 * DAY) }
    expect(sessionUser(claims, flagged, now)).toBeNull()
    expect(
      sessionUser(claims, { ...flagged, passwordIssuedAt: new Date(now - DAY) }, now)
    ).not.toBeNull()
  })

  it('defaults malformed meta to a plain user', () => {
    expect(parseMeta(null)).toEqual({ isAdmin: false, role: 'user', live: false })
    expect(parseMeta({ isAdmin: 'yes' })).toEqual({ isAdmin: false, role: 'user', live: false })
    expect(parseMeta({ isAdmin: true })).toEqual({ isAdmin: true, role: 'admin', live: false })
  })
})

describe('safeRedirect', () => {
  it.each([
    ['/live', '/live'],
    ['/vod?x=1#t', '/vod?x=1#t'],
    ['/blog/a/../b', '/blog/b']
  ])('keeps same-site path %s', (input, expected) => {
    expect(safeRedirect(input)).toBe(expected)
  })

  it.each([
    'https://evil.example',
    '//evil.example',
    '/.//evil.example',
    '/a/..//evil.example',
    '/%2e//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    'live',
    '',
    null,
    undefined,
    42
  ])('falls back for %s', (input) => {
    expect(safeRedirect(input)).toBe('/')
  })
})

describe('passwordVersion', () => {
  it('is unchanged for version 0, so adding the version signed nobody out', () => {
    expect(passwordVersion(hash, 0)).toBe(passwordVersion(hash))
    expect(passwordVersion(hash, 1)).not.toBe(passwordVersion(hash))
    expect(passwordVersion(hash, 2)).not.toBe(passwordVersion(hash, 1))
  })
})

describe('temporaryPasswordExpired', () => {
  const issued = (msAgo: number) => ({
    mustChangePassword: true,
    passwordIssuedAt: new Date(now - msAgo)
  })
  it('expires a still-unchanged generated password after 7 days', () => {
    expect(temporaryPasswordExpired(issued(TEMP_PASSWORD_TTL_MS - 60_000), now)).toBe(false)
    expect(temporaryPasswordExpired(issued(TEMP_PASSWORD_TTL_MS + 60_000), now)).toBe(true)
  })
  it('never expires a password the user chose, or one with no issue time', () => {
    expect(
      temporaryPasswordExpired({ mustChangePassword: false, passwordIssuedAt: new Date(0) }, now)
    ).toBe(false)
    expect(
      temporaryPasswordExpired({ mustChangePassword: true, passwordIssuedAt: null }, now)
    ).toBe(false)
  })
})
