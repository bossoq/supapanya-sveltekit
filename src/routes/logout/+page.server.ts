import { redirect } from '@sveltejs/kit'
import { clearSessionCookie } from '#lib/server/jwt.js'
import type { Actions, PageServerLoad } from './$types'

// Logging out changes state, so it is a POST (the header's form); a plain GET, such as a
// prefetch or a link someone else planted, only goes home
export const load: PageServerLoad = async () => {
  redirect(302, '/')
}

export const actions = {
  default: async ({ cookies }) => {
    clearSessionCookie(cookies)
    redirect(303, '/')
  }
} satisfies Actions
