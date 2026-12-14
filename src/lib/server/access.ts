// Which paths need a login or an admin, as a pure function so it can be unit tested. The hook in
// src/hooks.server.ts acts on the decision; route loads and actions still check for themselves.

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
  | { action: 'redirect'; location: string }

export const decideAccess = (
  pathname: string,
  search: string,
  user: Pick<UserInfo, 'meta'> | null
): Access => {
  const path = decodePath(pathname)
  if (!user) {
    if (isPublicPath(path)) return { action: 'allow' }
    if (isApiPath(path)) return { action: 'unauthorized' }
    return {
      action: 'redirect',
      location: `/login?redirectTo=${encodeURIComponent(pathname + search)}`
    }
  }
  if (!user.meta.isAdmin && isAdminPath(path)) return { action: 'redirect', location: '/' }
  if (path === '/login') return { action: 'redirect', location: '/' }
  return { action: 'allow' }
}
