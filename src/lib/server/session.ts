// Session token logic with no SvelteKit imports, so it can be unit tested. The secret and the
// cookie jar are passed in by src/lib/server/jwt.ts and src/hooks.server.ts.
import { createHash } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'

export const SESSION_COOKIE = 'accessToken'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7
/** However often it is renewed, a session ends this long after the login that started it. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30
/** A generated (temporary) password that is still unchanged after this long no longer works. */
export const TEMP_PASSWORD_TTL_MS = 1000 * 60 * 60 * 24 * 7

export interface SessionClaims {
  uid: number
  pv: string
  /** when the user logged in (seconds); kept when the token is renewed */
  at: number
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
  passwordIssuedAt: Date | null
  sessionVersion: number
}

const nowSeconds = (now: number) => Math.floor(now / 1000)

/**
 * A short fingerprint of the stored password hash and the account's session version. It goes
 * into the token, so changing the password (which changes the hash) or "sign out other devices"
 * (which bumps the version) ends every session signed before. Version 0 hashes the password hash
 * alone, as tokens did before the version existed, so adding it signed nobody out.
 */
export const passwordVersion = (passwordHash: string, sessionVersion = 0) =>
  createHash('sha256')
    .update(sessionVersion === 0 ? passwordHash : `${passwordHash}:${sessionVersion}`)
    .digest('base64url')
    .slice(0, 16)

/** A generated password the user still hasn't replaced, issued more than 7 days ago. */
export const temporaryPasswordExpired = (
  row: Pick<UserRow, 'mustChangePassword' | 'passwordIssuedAt'>,
  now = Date.now()
) =>
  row.mustChangePassword &&
  row.passwordIssuedAt !== null &&
  now - row.passwordIssuedAt.getTime() > TEMP_PASSWORD_TTL_MS

/**
 * Signs a session token. `at` is the login time: omit it for a new login, and pass the old
 * token's when renewing, so renewals never take the session past SESSION_MAX_AGE_SECONDS.
 */
export const signSession = (
  secret: Uint8Array,
  uid: number,
  pv: string,
  { at, now = Date.now() }: { at?: number; now?: number } = {}
): Promise<string> => {
  const iat = nowSeconds(now)
  const loginAt = at ?? iat
  return new SignJWT({ uid, pv, at: loginAt })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt(iat)
    .setExpirationTime(Math.min(iat + SESSION_TTL_SECONDS, loginAt + SESSION_MAX_AGE_SECONDS))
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
    // tokens signed before the login time was recorded count from their own issue time, so
    // their 30 days start at the first renewal after this change
    const at = payload.at === undefined ? iat : payload.at
    if (typeof at !== 'number' || at > iat) return null
    if (nowSeconds(now) - at > SESSION_MAX_AGE_SECONDS) return null
    return { uid, pv, at, iat, exp }
  } catch {
    return null
  }
}

/**
 * Re-issue the cookie once less than half of its lifetime is left (a sliding 7-day session), until
 * the token already runs to the 30-day limit and a new one could not last longer.
 */
export const needsRefresh = (claims: SessionClaims, now = Date.now()) =>
  claims.exp - nowSeconds(now) < SESSION_TTL_SECONDS / 2 &&
  claims.exp < claims.at + SESSION_MAX_AGE_SECONDS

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
 * deactivated, changed its password or signed out other devices after the token was signed, or
 * is still on a generated password that has expired.
 */
export const sessionUser = (
  claims: SessionClaims,
  row: UserRow | null,
  now = Date.now()
): UserInfo | null => {
  if (!row || !row.authorised) return null
  if (Number(row.id) !== claims.uid) return null
  if (passwordVersion(row.userPassword, row.sessionVersion) !== claims.pv) return null
  if (temporaryPasswordExpired(row, now)) return null
  return {
    id: Number(row.id),
    userLogin: row.userLogin,
    displayName: row.displayName,
    meta: parseMeta(row.meta),
    mustChangePassword: row.mustChangePassword,
    temporaryPassword: row.mustChangePassword && row.passwordIssuedAt !== null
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
