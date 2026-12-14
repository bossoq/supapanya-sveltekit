import { redirect } from '@sveltejs/kit'
import type { Handle } from '@sveltejs/kit/hooks'
import { sequence } from '@sveltejs/kit/hooks'
import { prisma } from '#lib/server/db.js'
import {
  clearSessionCookie,
  setSessionCookie,
  signSessionToken,
  verifySessionToken
} from '#lib/server/jwt.js'
import { needsRefresh, SESSION_COOKIE, sessionUser } from '#lib/server/session.js'

const publicPaths = [
  '/',
  '/blog',
  '/login',
  '/logout',
  '/contact',
  '/course',
  '/portfolio',
  '/review',
  '/sitemap.xml',
  '/studytips'
]
const adminPaths = ['/register', '/vodlist']

const matchesPath = (path: string, prefix: string) =>
  path === prefix || (prefix !== '/' && path.startsWith(prefix + '/'))

const isPublicPath = (path: string) => publicPaths.some((p) => matchesPath(path, p))
const isAdminPath = (path: string) => adminPaths.some((p) => matchesPath(path, p))

const session: Handle = async ({ event, resolve }) => {
  event.locals.user = null
  const token = event.cookies.get(SESSION_COOKIE)
  if (token) {
    const claims = await verifySessionToken(token)
    const row = claims
      ? await prisma.userTable.findUnique({
          where: { id: claims.uid },
          select: {
            id: true,
            userLogin: true,
            displayName: true,
            meta: true,
            authorised: true,
            userPassword: true
          }
        })
      : null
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

  // event.url has SvelteKit's /__data.json suffix stripped, so client-side navigations are
  // checked against the page path, not the data request path
  const { pathname, search } = event.url
  const user = event.locals.user

  if (!user && !isPublicPath(pathname)) {
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
    }
    redirect(302, `/login?redirectTo=${encodeURIComponent(pathname + search)}`)
  }
  if (user && !user.meta.isAdmin && isAdminPath(pathname)) {
    redirect(302, '/')
  }
  if (user && pathname === '/login') {
    redirect(302, '/')
  }
  return resolve(event)
}

const securityHeaders: Handle = async ({ event, resolve }) => {
  const response = await resolve(event)
  try {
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
