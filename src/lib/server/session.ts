// Session token logic with no SvelteKit imports, so it can be unit tested. The secret and the
// cookie jar are passed in by src/lib/server/jwt.ts and src/hooks.server.ts.
import { createHash } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'

export const SESSION_COOKIE = 'accessToken'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7

export interface SessionClaims {
  uid: number
  pv: string
  iat: number
  exp: number
}

export interface UserRow {
  id: bigint | number
  userLogin: string
  displayName: string
  meta: unknown
  authorised: boolean
  userPassword: string
  mustChangePassword: boolean
}

const nowSeconds = (now: number) => Math.floor(now / 1000)

/**
 * A short fingerprint of the stored password hash. It goes into the token, so changing the
 * password (which changes the hash) ends every session signed before the change.
 */
export const passwordVersion = (passwordHash: string) =>
  createHash('sha256').update(passwordHash).digest('base64url').slice(0, 16)

export const signSession = (
  secret: Uint8Array,
  uid: number,
  pv: string,
  now = Date.now()
): Promise<string> => {
  const iat = nowSeconds(now)
  return new SignJWT({ uid, pv })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_TTL_SECONDS)
    .sign(secret)
}

/** Returns the claims of a valid, unexpired session token, or null for anything else. */
export const verifySession = async (
  secret: Uint8Array,
  token: string,
  now = Date.now()
): Promise<SessionClaims | null> => {
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
      requiredClaims: ['exp', 'iat'],
      currentDate: new Date(now)
    })
    const { uid, pv, iat, exp } = payload
    if (typeof uid !== 'number' || !Number.isSafeInteger(uid) || uid <= 0) return null
    if (typeof pv !== 'string' || pv.length === 0) return null
    if (typeof iat !== 'number' || typeof exp !== 'number') return null
    return { uid, pv, iat, exp }
  } catch {
    return null
  }
}

/** Re-issue the cookie once less than half of its lifetime is left (a sliding 7-day session). */
export const needsRefresh = (claims: SessionClaims, now = Date.now()) =>
  claims.exp - nowSeconds(now) < SESSION_TTL_SECONDS / 2

const defaultMeta = { isAdmin: false, role: 'user', live: false }

export const parseMeta = (meta: unknown): UserInfo['meta'] => {
  if (!meta || typeof meta !== 'object') return { ...defaultMeta }
  const m = meta as Record<string, unknown>
  const isAdmin = m.isAdmin === true
  return {
    isAdmin,
    role: typeof m.role === 'string' ? m.role : isAdmin ? 'admin' : 'user',
    live: m.live === true
  }
}

/**
 * The user a session token belongs to, or null when the account no longer exists, was
 * deactivated, or changed its password after the token was signed.
 */
export const sessionUser = (claims: SessionClaims, row: UserRow | null): UserInfo | null => {
  if (!row || !row.authorised) return null
  if (Number(row.id) !== claims.uid) return null
  if (passwordVersion(row.userPassword) !== claims.pv) return null
  return {
    id: Number(row.id),
    userLogin: row.userLogin,
    displayName: row.displayName,
    meta: parseMeta(row.meta),
    mustChangePassword: row.mustChangePassword
  }
}

/**
 * Accept only same-site paths for post-login redirects ("/live?x=1"), never "//evil.com",
 * "/\evil.com" or absolute URLs.
 */
export const safeRedirect = (target: unknown, fallback = '/'): string => {
  if (typeof target !== 'string' || !target.startsWith('/')) return fallback
  if (target.startsWith('//') || target.startsWith('/\\')) return fallback
  try {
    const base = 'http://same.invalid'
    const url = new URL(target, base)
    if (url.origin !== base) return fallback
    // check the normalised result too: "/.//evil.com" becomes "//evil.com" once the dot segment
    // is resolved, and the browser reads that as another host
    const out = url.pathname + url.search + url.hash
    if (out.startsWith('//') || out.startsWith('/\\')) return fallback
    return out
  } catch {
    return fallback
  }
}
