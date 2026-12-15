import bcrypt from 'bcryptjs'
import { fail, redirect } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { setSessionCookie, signSessionToken } from '#lib/server/jwt.js'
import { releaseAttempt, reserveAttempt } from '#lib/server/loginThrottle.js'
import { passwordVersion, safeRedirect } from '#lib/server/session.js'
import { passwordError } from '#lib/server/userAdmin.js'
import { replacePasswordIfUnchanged } from '#lib/server/passwordChange.js'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) redirect(302, '/login?redirectTo=%2Faccount')
  return { user: locals.user }
}

// a stolen session must not be able to guess the current password without limit
const MAX_CURRENT_PASSWORD_FAILURES = 5

export const actions = {
  password: async ({ locals, request, cookies, url }) => {
    if (!locals.user) return fail(401, { message: 'กรุณาเข้าสู่ระบบ' })
    const data = await request.formData()
    const current = data.get('current')?.toString() ?? ''
    const next = data.get('password')?.toString()
    const confirm = data.get('confirm')?.toString()

    const problem = passwordError(next)
    if (problem) return fail(400, { message: problem })
    if (next !== confirm) return fail(400, { message: 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน' })

    const keys = [
      {
        key: `account:${locals.user.id}`,
        limit: MAX_CURRENT_PASSWORD_FAILURES,
        clearOnSuccess: true
      }
    ]
    if (!(await reserveAttempt(prisma, keys)).allowed) {
      return fail(429, { message: 'ลองรหัสผ่านผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่' })
    }
    const row = await prisma.userTable.findUnique({
      where: { id: locals.user.id },
      select: { userPassword: true, sessionVersion: true }
    })
    if (!row || !(await bcrypt.compare(current, row.userPassword))) {
      return fail(400, { message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' })
    }
    await releaseAttempt(prisma, keys)
    if (next === current) {
      return fail(400, { message: 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม' })
    }
    const hash = await bcrypt.hash(next as string, 10)
    if (!(await replacePasswordIfUnchanged(prisma, locals.user.id, row.userPassword, hash))) {
      // an admin reset the password while this request ran; the reset stands, and this session
      // ends on the next request
      return fail(409, { message: 'รหัสผ่านของบัญชีนี้เพิ่งถูกเปลี่ยน กรุณาเข้าสู่ระบบใหม่' })
    }
    // other devices are signed out by the new password version; keep this one signed in
    setSessionCookie(
      cookies,
      await signSessionToken(locals.user.id, passwordVersion(hash, row.sessionVersion))
    )
    // a forced change (generated password) carries on to the page the user was heading for
    if (locals.user.mustChangePassword)
      redirect(303, safeRedirect(url.searchParams.get('redirectTo')))
    return { success: true }
  },
  // ends every other session of this account (a lost phone, a shared computer someone forgot to
  // log out of); this device gets a token with the new version and stays signed in
  otherDevices: async ({ locals, cookies }) => {
    if (!locals.user) return fail(401, { message: 'กรุณาเข้าสู่ระบบ' })
    const row = await prisma.userTable.update({
      where: { id: locals.user.id },
      data: { sessionVersion: { increment: 1 } },
      select: { userPassword: true, sessionVersion: true }
    })
    setSessionCookie(
      cookies,
      await signSessionToken(locals.user.id, passwordVersion(row.userPassword, row.sessionVersion))
    )
    return { signedOut: true }
  }
} satisfies Actions
