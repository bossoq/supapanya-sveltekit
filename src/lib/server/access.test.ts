import { describe, expect, it } from 'vitest'
import { decideAccess, decodePath } from './access.js'

const student = { meta: { isAdmin: false, role: 'user', live: true } }
const admin = { meta: { isAdmin: true, role: 'admin', live: true } }

describe('decideAccess', () => {
  it.each(['/', '/blog', '/blog/my-post', '/login', '/sitemap.xml', '/contact'])(
    'lets anyone see %s',
    (path) => expect(decideAccess(path, '', null)).toEqual({ action: 'allow' })
  )

  it('sends anonymous visitors of private pages to login, keeping the path and query', () => {
    expect(decideAccess('/vod', '?x=1', null)).toEqual({
      action: 'redirect',
      location: '/login?redirectTo=%2Fvod%3Fx%3D1'
    })
  })

  it('does not treat lookalike prefixes as public', () => {
    expect(decideAccess('/blogger', '', null).action).toBe('redirect')
    expect(decideAccess('/loginx', '', null).action).toBe('redirect')
  })

  it('answers anonymous API calls with 401 instead of a redirect', () => {
    expect(decideAccess('/api/blogUpdate', '', null)).toEqual({ action: 'unauthorized' })
    expect(decideAccess('/api', '', null)).toEqual({ action: 'unauthorized' })
  })

  it('keeps students out of admin pages, including encoded and nested paths', () => {
    for (const path of ['/register', '/vodlist', '/vodlist/x', '/%72egister']) {
      expect(decideAccess(path, '', student)).toEqual({ action: 'redirect', location: '/' })
    }
    expect(decideAccess('/register', '', admin)).toEqual({ action: 'allow' })
  })

  it('sends logged-in users away from the login page, to its redirectTo if same-site', () => {
    expect(decideAccess('/login', '', student)).toEqual({ action: 'redirect', location: '/' })
    expect(decideAccess('/login', '?redirectTo=%2Fvod%3Fx%3D1', student)).toEqual({
      action: 'redirect',
      location: '/vod?x=1'
    })
    for (const target of [
      'https://evil.example',
      '//evil.example',
      '/login',
      '/login?redirectTo=/x'
    ]) {
      expect(decideAccess('/login', `?redirectTo=${encodeURIComponent(target)}`, student)).toEqual({
        action: 'redirect',
        location: '/'
      })
    }
  })

  it('lets logged-in users through to private pages', () => {
    expect(decideAccess('/vod', '', student)).toEqual({ action: 'allow' })
  })
})

describe('decodePath', () => {
  it('decodes like the router but keeps %25', () => {
    expect(decodePath('/%72egister')).toBe('/register')
    expect(decodePath('/a%25b')).toBe('/a%25b')
    expect(decodePath('/%E0%A4%A')).toBe('/%E0%A4%A')
  })
})

describe('admin pages added for the users and new-article screens', () => {
  it.each(['/users', '/blog/new'])('keeps students out of %s', (path) => {
    expect(decideAccess(path, '', student)).toEqual({ action: 'redirect', location: '/' })
    expect(decideAccess(path, '', admin)).toEqual({ action: 'allow' })
  })
})

describe('decideAccess for paths with no route', () => {
  it.each(['/nonexistent', '/wp-login.php', '/favicon.ico', '/vod/nothing-here', '/register/x'])(
    'lets %s fall through to the 404 page instead of the login page',
    (path) => {
      expect(decideAccess(path, '', null, false)).toEqual({ action: 'allow' })
      expect(decideAccess(path, '', student, false)).toEqual({ action: 'allow' })
    }
  )

  it('still answers anonymous API calls with 401', () => {
    expect(decideAccess('/api/nothing', '', null, false)).toEqual({ action: 'unauthorized' })
  })

  it('still gates real routes', () => {
    expect(decideAccess('/vod', '', null, true)).toMatchObject({ action: 'redirect' })
    expect(decideAccess('/register', '', student, true)).toEqual({
      action: 'redirect',
      location: '/'
    })
  })
})

describe('decideAccess with a generated password', () => {
  const fresh = { ...student, mustChangePassword: true }
  const freshAdmin = { ...admin, mustChangePassword: true }

  it('only lets the user reach /account and log out', () => {
    expect(decideAccess('/account', '', fresh)).toEqual({ action: 'allow' })
    expect(decideAccess('/logout', '', fresh)).toEqual({ action: 'allow' })
  })

  it('sends every other page to /account, remembering where the user was going', () => {
    expect(decideAccess('/vod', '?v=2', fresh)).toEqual({
      action: 'redirect',
      location: '/account?redirectTo=%2Fvod%3Fv%3D2'
    })
    expect(decideAccess('/blog', '', fresh)).toEqual({
      action: 'redirect',
      location: '/account?redirectTo=%2Fblog'
    })
    expect(decideAccess('/', '', fresh)).toEqual({ action: 'redirect', location: '/account' })
    expect(decideAccess('/login', '', fresh)).toEqual({ action: 'redirect', location: '/account' })
    expect(decideAccess('/users', '', freshAdmin)).toMatchObject({ action: 'redirect' })
  })

  it('refuses the API with its own answer, and still 404s unknown pages', () => {
    expect(decideAccess('/api/listClassrooms', '', fresh)).toEqual({
      action: 'passwordChangeRequired'
    })
    expect(decideAccess('/nothing', '', fresh, false)).toEqual({ action: 'allow' })
  })

  it('leaves users without the flag alone', () => {
    expect(decideAccess('/vod', '', { ...student, mustChangePassword: false })).toEqual({
      action: 'allow'
    })
  })
})
