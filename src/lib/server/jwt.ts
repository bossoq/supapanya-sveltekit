import type { Cookies } from '@sveltejs/kit'
import { JWT_SECRET } from '$app/env/private'
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  signSession,
  verifySession,
  type SessionClaims
} from './session.js'

const secret = new TextEncoder().encode(JWT_SECRET)

/** `at`: the login time of the session being renewed; omit for a new login */
export const signSessionToken = (uid: number, pv: string, at?: number) =>
  signSession(secret, uid, pv, { at })

export const verifySessionToken = (token: string): Promise<SessionClaims | null> =>
  verifySession(secret, token)

// One place for the cookie options, used by the hook, login and logout
const cookieOptions = { httpOnly: true, sameSite: 'lax', path: '/' } as const

export const setSessionCookie = (cookies: Cookies, token: string) =>
  cookies.set(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_SECONDS })

export const clearSessionCookie = (cookies: Cookies) =>
  cookies.delete(SESSION_COOKIE, cookieOptions)
