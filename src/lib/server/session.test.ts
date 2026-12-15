import { describe, expect, it } from 'vitest'
import { SignJWT } from 'jose'
import {
  needsRefresh,
  parseMeta,
  passwordVersion,
  safeRedirect,
  SESSION_TTL_SECONDS,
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
  authorised: true,
  userPassword: hash
}

describe('session tokens', () => {
  it('round-trips uid and password version with a 7-day expiry', async () => {
    const token = await signSession(secret, 7, passwordVersion(hash), now)
    const claims = await verifySession(secret, token, now + 1000)
    expect(claims).toMatchObject({ uid: 7, pv: passwordVersion(hash) })
    expect(claims!.exp - claims!.iat).toBe(SESSION_TTL_SECONDS)
  })

  it('rejects expired, tampered and foreign tokens', async () => {
    const token = await signSession(secret, 7, 'pv', now)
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

  it('refreshes once less than half the lifetime is left', async () => {
    const token = await signSession(secret, 7, 'pv', now)
    const claims = (await verifySession(secret, token, now))!
    const half = (SESSION_TTL_SECONDS / 2) * 1000
    expect(needsRefresh(claims, now + half - 60_000)).toBe(false)
    expect(needsRefresh(claims, now + half + 60_000)).toBe(true)
  })
})

describe('sessionUser', () => {
  const claims = { uid: 7, pv: passwordVersion(hash), iat: 0, exp: 0 }

  it('builds the user from the database row', () => {
    expect(sessionUser(claims, row)).toEqual({
      id: 7,
      userLogin: 'student',
      displayName: 'Student',
      meta: { isAdmin: false, role: 'user', live: true },
      mustChangePassword: false
    })
  })

  it('rejects missing, deactivated and re-passworded accounts', () => {
    expect(sessionUser(claims, null)).toBeNull()
    expect(sessionUser(claims, { ...row, authorised: false })).toBeNull()
    expect(sessionUser(claims, { ...row, userPassword: hash + 'x' })).toBeNull()
    expect(sessionUser(claims, { ...row, id: 8n })).toBeNull()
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
