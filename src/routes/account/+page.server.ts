import bcrypt from 'bcryptjs'
import { fail, redirect } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { setSessionCookie, signSessionToken } from '#lib/server/jwt.js'
import { passwordVersion } from '#lib/server/session.js'
import { passwordError } from '#lib/server/userAdmin.js'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) redirect(302, '/login?redirectTo=%2Faccount')
  return { user: locals.user }
}

export const actions = {
  password: async ({ locals, request, cookies }) => {
    if (!locals.user) return fail(401, { message: 'กรุณาเข้าสู่ระบบ' })
    const data = await request.formData()
    const current = data.get('current')?.toString() ?? ''
    const next = data.get('password')?.toString()
    const confirm = data.get('confirm')?.toString()

    const problem = passwordError(next)
    if (problem) return fail(400, { message: problem })
    if (next !== confirm) return fail(400, { message: 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน' })

    const row = await prisma.userTable.findUnique({
      where: { id: locals.user.id },
      select: { userPassword: true }
    })
    if (!row || !(await bcrypt.compare(current, row.userPassword))) {
      return fail(400, { message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' })
    }
    const hash = await bcrypt.hash(next as string, 10)
    await prisma.userTable.update({ where: { id: locals.user.id }, data: { userPassword: hash } })
    // other devices are signed out by the new password version; keep this one signed in
    setSessionCookie(cookies, await signSessionToken(locals.user.id, passwordVersion(hash)))
    return { success: true }
  }
} satisfies Actions
