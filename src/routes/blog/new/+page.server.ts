import { error, redirect } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) redirect(302, '/login?redirectTo=%2Fblog%2Fnew')
  if (!locals.user.meta.isAdmin) error(403, 'ไม่มีสิทธิ์เข้าถึงหน้านี้')
  return {}
}
