import bcrypt from 'bcryptjs'
import { error, fail, redirect } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import type { Actions, PageServerLoad } from './$types'
import { isUniqueViolation } from '#lib/server/validate.js'
import { passwordError } from '#lib/server/userAdmin.js'

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) error(401, 'Unauthorized')
  if (!locals.user.meta.isAdmin) error(403, 'ไม่มีสิทธิ์เข้าถึงหน้านี้')
  return {}
}

export const actions = {
  default: async ({ locals, request }) => {
    if (!locals.user?.meta.isAdmin) {
      return fail(403, { message: 'ไม่มีสิทธิ์ทำรายการนี้' })
    }

    const data = await request.formData()
    const username = data.get('username')?.toString().trim().toLowerCase()
    const displayName = data.get('displayName')?.toString().trim()
    const password = data.get('password')?.toString()
    const isAdmin = data.get('isAdmin') === 'on'
    const live = data.get('live') === 'on'

    if (!username) return fail(400, { message: 'Username is required' })
    if (!displayName) return fail(400, { message: 'Display name is required' })
    const problem = passwordError(password)
    if (problem) return fail(400, { message: problem })

    const existing = await prisma.userTable.findFirst({ where: { userLogin: username } })
    if (existing) return fail(409, { message: 'Username already taken' })

    const hashed = await bcrypt.hash(password as string, 10)
    try {
      await prisma.userTable.create({
        data: {
          userLogin: username,
          displayName,
          userPassword: hashed,
          authorised: true,
          meta: { isAdmin, role: isAdmin ? 'admin' : 'user', live }
        }
      })
    } catch (e) {
      // two admins registering the same name at once: the unique index wins
      if (isUniqueViolation(e)) return fail(409, { message: 'Username already taken' })
      throw e
    }

    return redirect(302, '/register?success=1')
  }
} satisfies Actions
