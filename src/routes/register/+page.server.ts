import bcrypt from 'bcryptjs'
import { error, fail } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import type { Actions, PageServerLoad } from './$types'
import { isUniqueViolation } from '#lib/server/validate.js'
import { displayNameError, usernameError } from '#lib/server/userAdmin.js'
import { generatePassword } from '#lib/server/passwords.js'
import { recordAudit } from '#lib/server/audit.js'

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
    const actorId = locals.user.id

    const data = await request.formData()
    const username = data.get('username')?.toString().trim().toLowerCase()
    const displayName = data.get('displayName')?.toString().trim()
    const isAdmin = data.get('isAdmin') === 'on'
    const live = data.get('live') === 'on'

    const problem = usernameError(username) ?? displayNameError(displayName)
    if (problem) return fail(400, { message: problem })

    const existing = await prisma.userTable.findFirst({ where: { userLogin: username as string } })
    if (existing) return fail(409, { message: 'Username already taken' })

    // the admin never picks the password: it's generated, shown once, and must be changed at the
    // first login (the hook keeps the user on /account until then)
    const password = generatePassword()
    const hashed = await bcrypt.hash(password, 10)
    try {
      // the account and its log entry together
      await prisma.$transaction(async (tx) => {
        const user = await tx.userTable.create({
          data: {
            userLogin: username as string,
            displayName: displayName as string,
            userPassword: hashed,
            authorised: true,
            mustChangePassword: true,
            passwordIssuedAt: new Date(),
            meta: { isAdmin, role: isAdmin ? 'admin' : 'user', live }
          },
          select: { id: true }
        })
        await recordAudit(tx, {
          actorId,
          targetId: user.id,
          action: 'create',
          detail: { isAdmin, live }
        })
      })
    } catch (e) {
      // two admins registering the same name at once: the unique index wins
      if (isUniqueViolation(e)) return fail(409, { message: 'Username already taken' })
      throw e
    }

    return {
      created: { displayName: displayName as string, username: username as string, password }
    }
  }
} satisfies Actions
