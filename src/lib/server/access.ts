// Which paths need a login or an admin, as a pure function so it can be unit tested. The hook in
// src/hooks.server.ts acts on the decision; route loads and actions still check for themselves.

import { safeRedirect } from './session.js'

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
const adminPaths = ['/blog/new', '/register', '/users', '/vodlist']

const matchesPath = (path: string, prefix: string) =>
  path === prefix || (prefix !== '/' && path.startsWith(prefix + '/'))

/** Decodes like SvelteKit's router does (keeping %25), so "/%72egister" is seen as "/register". */
export const decodePath = (pathname: string) => {
  try {
    return pathname.split('%25').map(decodeURI).join('%25')
  } catch {
    return pathname
  }
}

export const isPublicPath = (path: string) => publicPaths.some((p) => matchesPath(path, p))
export const isAdminPath = (path: string) => adminPaths.some((p) => matchesPath(path, p))
export const isApiPath = (path: string) => matchesPath(path, '/api')

export type Access =
  | { action: 'allow' }
  | { action: 'unauthorized' } // 401 JSON for the API
  | { action: 'passwordChangeRequired' } // 403 JSON for the API
  | { action: 'redirect'; location: string }

/**
 * `routeFound` is false when no page or endpoint matches the path: such a request falls through to
 * SvelteKit's 404 rather than a login redirect, so crawlers and bot probes see a real "not found".
 */
/** Where /login sends someone who is already logged in: its same-site `redirectTo`, else home. */
const loginTarget = (search: string) => {
  const target = safeRedirect(new URLSearchParams(search).get('redirectTo'))
  return matchesPath(decodePath(target.split(/[?#]/)[0]), '/login') ? '/' : target
}

export const decideAccess = (
  pathname: string,
  search: string,
  user: (Pick<UserInfo, 'meta'> & { mustChangePassword?: boolean }) | null,
  routeFound = true
): Access => {
  const path = decodePath(pathname)
  if (!routeFound && !isApiPath(path)) return { action: 'allow' }
  if (!user) {
    if (isPublicPath(path)) return { action: 'allow' }
    if (isApiPath(path)) return { action: 'unauthorized' }
    return {
      action: 'redirect',
      location: `/login?redirectTo=${encodeURIComponent(pathname + search)}`
    }
  }
  // a generated password (new account or admin reset) must be replaced before anything else;
  // /account sends the user on to `redirectTo` once it's done
  if (user.mustChangePassword) {
    if (path === '/account' || path === '/logout') return { action: 'allow' }
    if (isApiPath(path)) return { action: 'passwordChangeRequired' }
    const back = path === '/' || path === '/login' ? '' : pathname + search
    return {
      action: 'redirect',
      location: back ? `/account?redirectTo=${encodeURIComponent(back)}` : '/account'
    }
  }
  if (!user.meta.isAdmin && isAdminPath(path)) return { action: 'redirect', location: '/' }
  // already logged in: go where the login link was meant to take them
  if (path === '/login') return { action: 'redirect', location: loginTarget(search) }
  return { action: 'allow' }
}
