import { error, redirect } from '@sveltejs/kit'
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks'
import { sequence } from '@sveltejs/kit/hooks'
import { prisma } from '#lib/server/db.js'
import {
  clearSessionCookie,
  setSessionCookie,
  signSessionToken,
  verifySessionToken
} from '#lib/server/jwt.js'
import { needsRefresh, SESSION_COOKIE, sessionUser } from '#lib/server/session.js'
import { decideAccess } from '#lib/server/access.js'
import { isDatabaseUnavailable, OUTAGE_MESSAGE } from '#lib/server/dbErrors.js'

const select = {
  id: true,
  userLogin: true,
  displayName: true,
  meta: true,
  authorised: true,
  userPassword: true,
  mustChangePassword: true
} as const

// event.url has SvelteKit's /__data.json suffix stripped, so client-side navigations are checked
// against the page path, not the data request path
const gate: Handle = ({ event, resolve }) => {
  const access = decideAccess(
    event.url.pathname,
    event.url.search,
    event.locals.user,
    event.route.id !== null
  )
  if (access.action === 'unauthorized') {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (access.action === 'passwordChangeRequired') {
    return Response.json(
      { success: false, message: 'กรุณาเปลี่ยนรหัสผ่านก่อนใช้งาน' },
      { status: 403 }
    )
  }
  if (access.action === 'redirect') redirect(302, access.location)
  return resolve(event)
}

const session: Handle = async ({ event, resolve }) => {
  event.locals.user = null
  const token = event.cookies.get(SESSION_COOKIE)
  if (token) {
    const claims = await verifySessionToken(token)
    let row
    try {
      row = claims ? await prisma.userTable.findUnique({ where: { id: claims.uid }, select }) : null
    } catch (e) {
      // database unreachable: keep the cookie, and rather than treat a member as logged out (a
      // login redirect or a 401), answer 503 wherever a login would be needed. Public pages are
      // served as to an anonymous visitor.
      console.error('session lookup failed', e)
      const access = decideAccess(
        event.url.pathname,
        event.url.search,
        null,
        event.route.id !== null
      )
      if (access.action === 'allow') return gate({ event, resolve })
      if (access.action === 'unauthorized') {
        return Response.json(
          { success: false, message: OUTAGE_MESSAGE },
          { status: 503, headers: { 'retry-after': '30' } }
        )
      }
      error(503, OUTAGE_MESSAGE)
    }
    const user = claims ? sessionUser(claims, row) : null
    if (claims && user) {
      event.locals.user = user
      if (needsRefresh(claims)) {
        setSessionCookie(event.cookies, await signSessionToken(user.id, claims.pv))
      }
    } else {
      // bad, expired or revoked token: drop it and carry on as an anonymous visitor
      clearSessionCookie(event.cookies)
    }
  }
  return gate({ event, resolve })
}

const securityHeaders: Handle = async ({ event, resolve }) => {
  const response = await resolve(event)
  try {
    // ask clients and crawlers to come back later rather than treat an outage as a broken page
    if (response.status === 503 && !response.headers.has('retry-after')) {
      response.headers.set('retry-after', '30')
    }
    response.headers.set('X-Content-Type-Options', 'nosniff')
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    response.headers.set('X-Frame-Options', 'DENY')
    response.headers.set(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
    )
  } catch {
    // some responses (e.g. a proxied fetch) have immutable headers; leave those alone
  }
  return response
}

export const handle = sequence(securityHeaders, session)

// A load, action or endpoint that can't reach the database answers 503 with the outage message
// (shown by +error.svelte) instead of a generic 500. Everything else keeps SvelteKit's defaults.
export const handleError: HandleServerError = ({ error, kind, event }) => {
  if (kind !== 'unknown') return
  if (isDatabaseUnavailable(error)) {
    console.error('database unavailable', event.url.pathname, error)
    return { status: 503, message: OUTAGE_MESSAGE }
  }
  console.error(error)
}
