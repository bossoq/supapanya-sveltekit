import bcrypt from 'bcryptjs'
import { fail, redirect } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import type { Actions } from './$types'
import { setSessionCookie, signSessionToken } from '#lib/server/jwt.js'
import { passwordVersion, safeRedirect, temporaryPasswordExpired } from '#lib/server/session.js'
import { releaseAttempt, reserveAttempt, throttleKeys } from '#lib/server/loginThrottle.js'

// Compared against when the account does not exist or is deactivated, so every failed login
// costs the same bcrypt work and response time does not reveal which usernames exist
const DUMMY_HASH = '$2b$10$VjLfwqgkhi9gpPPCKvWnYO1AH2pqDV/y/HLrUX2QsR5BcDg9ML75u'

const WRONG_CREDENTIALS = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'
const TOO_MANY = 'เข้าสู่ระบบผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่'
const TEMP_EXPIRED =
  'รหัสผ่านชั่วคราวนี้หมดอายุแล้ว (ใช้ได้ 7 วัน) กรุณาติดต่อสถาบันเพื่อขอรหัสผ่านใหม่'

export const actions = {
  default: async ({ cookies, request, getClientAddress }) => {
    const data = await request.formData()
    const username = data.get('username')?.toString().trim().toLowerCase() ?? ''
    const password = data.get('password')?.toString() ?? ''
    const redirectTo = safeRedirect(data.get('redirectTo'))

    if (!username) return fail(400, { username, message: 'กรุณากรอกชื่อผู้ใช้' })
    if (!password) return fail(400, { username, message: 'กรุณากรอกรหัสผ่าน' })

    const keys = throttleKeys(getClientAddress(), username)
    if (!(await reserveAttempt(prisma, keys)).allowed) {
      return fail(429, { username, message: TOO_MANY })
    }

    const user = await prisma.userTable.findUnique({
      where: { userLogin: username },
      select: {
        id: true,
        userPassword: true,
        authorised: true,
        mustChangePassword: true,
        passwordIssuedAt: true,
        sessionVersion: true
      }
    })
    const active = !!user && user.authorised
    const match = await bcrypt.compare(password, active ? user.userPassword : DUMMY_HASH)
    if (!active || !match) {
      return fail(401, { username, message: WRONG_CREDENTIALS })
    }

    await releaseAttempt(prisma, keys)
    // told only after the right password, so it reveals nothing to someone guessing
    if (temporaryPasswordExpired(user)) return fail(403, { username, message: TEMP_EXPIRED })
    const token = await signSessionToken(
      Number(user.id),
      passwordVersion(user.userPassword, user.sessionVersion)
    )
    setSessionCookie(cookies, token)
    redirect(303, redirectTo)
  }
} satisfies Actions
