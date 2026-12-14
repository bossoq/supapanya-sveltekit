import bcrypt from 'bcryptjs'
import { error, fail } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { parseMeta } from '#lib/server/session.js'
import { parseId } from '#lib/server/validate.js'
import { passwordError, userChangeError, type UserChange } from '#lib/server/userAdmin.js'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) error(401, 'Unauthorized')
  if (!locals.user.meta.isAdmin) error(403, 'Forbidden')
  const users = await prisma.userTable.findMany({
    orderBy: [{ authorised: 'desc' }, { displayName: 'asc' }],
    select: {
      id: true,
      userLogin: true,
      displayName: true,
      meta: true,
      authorised: true,
      registeredDate: true
    }
  })
  return {
    me: locals.user.id,
    users: users.map((u) => ({
      id: Number(u.id),
      userLogin: u.userLogin,
      displayName: u.displayName,
      meta: parseMeta(u.meta),
      authorised: u.authorised,
      registeredDate: u.registeredDate
    }))
  }
}

const countActiveAdmins = async () =>
  prisma.userTable.count({
    where: { authorised: true, meta: { path: ['isAdmin'], equals: true } }
  })

/** Loads the target user, runs the guards, then applies `apply`. */
const change =
  (
    kind: (data: FormData) => UserChange,
    apply: (id: bigint, data: FormData, meta: UserInfo['meta']) => Promise<unknown> | string | null
  ) =>
  async ({ locals, request }: { locals: App.Locals; request: Request }) => {
    if (!locals.user?.meta.isAdmin) return fail(403, { message: 'Forbidden' })
    const data = await request.formData()
    const id = parseId(data.get('id')?.toString())
    if (id === null) return fail(400, { message: 'ไม่พบผู้ใช้' })
    const target = await prisma.userTable.findUnique({
      where: { id },
      select: { id: true, meta: true, authorised: true }
    })
    if (!target) return fail(404, { message: 'ไม่พบผู้ใช้' })
    const meta = parseMeta(target.meta)
    const what = kind(data)
    const guard = userChangeError(
      locals.user.id,
      { id, isAdmin: meta.isAdmin, authorised: target.authorised },
      what,
      await countActiveAdmins()
    )
    if (guard) return fail(400, { id, message: guard })
    const result = await apply(target.id, data, meta)
    if (typeof result === 'string') return fail(400, { id, message: result })
    return { id, success: true }
  }

const on = (data: FormData, name: string) => data.get(name) === 'true'

export const actions = {
  setLive: change(
    (d) => (on(d, 'live') ? 'liveOn' : 'liveOff'),
    (id, d, meta) =>
      prisma.userTable.update({ where: { id }, data: { meta: { ...meta, live: on(d, 'live') } } })
  ),
  setAdmin: change(
    (d) => (on(d, 'admin') ? 'promote' : 'demote'),
    (id, d, meta) => {
      const isAdmin = on(d, 'admin')
      return prisma.userTable.update({
        where: { id },
        data: { meta: { ...meta, isAdmin, role: isAdmin ? 'admin' : 'user' } }
      })
    }
  ),
  setActive: change(
    (d) => (on(d, 'active') ? 'activate' : 'deactivate'),
    // deactivating ends the user's sessions on their next request (the hook checks authorised)
    (id, d) => prisma.userTable.update({ where: { id }, data: { authorised: on(d, 'active') } })
  ),
  resetPassword: change(
    () => 'password',
    async (id, d) => {
      const password = d.get('password')?.toString()
      const problem = passwordError(password)
      if (problem) return problem
      // a new hash changes the session's password version, so the user is signed out everywhere
      await prisma.userTable.update({
        where: { id },
        data: { userPassword: await bcrypt.hash(password as string, 10) }
      })
      return null
    }
  ),
  rename: change(
    () => 'rename',
    (id, d) => {
      const displayName = d.get('displayName')?.toString().trim()
      if (!displayName || displayName.length > 100)
        return 'กรุณากรอกชื่อที่แสดง (ไม่เกิน 100 ตัวอักษร)'
      return prisma.userTable.update({ where: { id }, data: { displayName } })
    }
  )
} satisfies Actions
