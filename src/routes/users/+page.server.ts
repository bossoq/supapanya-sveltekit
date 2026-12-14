import bcrypt from 'bcryptjs'
import { error, fail } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { parseMeta } from '#lib/server/session.js'
import { parseId } from '#lib/server/validate.js'
import {
  mergeMeta,
  passwordError,
  userChangeError,
  type UserChange
} from '#lib/server/userAdmin.js'
import type { Prisma } from '@prisma/client'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) error(401, 'Unauthorized')
  if (!locals.user.meta.isAdmin) error(403, 'ไม่มีสิทธิ์เข้าถึงหน้านี้')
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

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]
type Apply = (
  tx: Tx,
  id: bigint,
  data: FormData,
  rawMeta: unknown
) => Promise<unknown> | string | null

// every change that could remove an admin takes this lock, so two admins demoting each other at
// the same moment are serialised and the second one sees the first one's result
const USERS_LOCK = 7_301_001

/** Loads the target, runs the guards and applies the change in one locked transaction. */
const change =
  (kind: (data: FormData) => UserChange, apply: Apply) =>
  async ({ locals, request }: { locals: App.Locals; request: Request }) => {
    const actor = locals.user
    if (!actor?.meta.isAdmin) return fail(403, { message: 'ไม่มีสิทธิ์ทำรายการนี้' })
    const data = await request.formData()
    const id = parseId(data.get('id')?.toString())
    if (id === null) return fail(400, { message: 'ไม่พบผู้ใช้' })
    const what = kind(data)

    const outcome = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${USERS_LOCK})`
      const target = await tx.userTable.findUnique({
        where: { id },
        select: { id: true, meta: true, authorised: true }
      })
      if (!target) return { status: 404, message: 'ไม่พบผู้ใช้' }
      const activeAdmins = await tx.userTable.count({
        where: { authorised: true, meta: { path: ['isAdmin'], equals: true } }
      })
      const guard = userChangeError(
        actor.id,
        { id, isAdmin: parseMeta(target.meta).isAdmin, authorised: target.authorised },
        what,
        activeAdmins
      )
      if (guard) return { status: 400, message: guard }
      const result = await apply(tx, target.id, data, target.meta)
      if (typeof result === 'string') return { status: 400, message: result }
      return null
    })
    if (outcome) return fail(outcome.status, { id, message: outcome.message })
    return { id, success: true }
  }

const on = (data: FormData, name: string) => data.get(name) === 'true'

export const actions = {
  setLive: change(
    (d) => (on(d, 'live') ? 'liveOn' : 'liveOff'),
    (tx, id, d, raw) =>
      tx.userTable.update({
        where: { id },
        data: { meta: mergeMeta(raw, { live: on(d, 'live') }) as Prisma.InputJsonObject }
      })
  ),
  setAdmin: change(
    (d) => (on(d, 'admin') ? 'promote' : 'demote'),
    (tx, id, d, raw) =>
      tx.userTable.update({
        where: { id },
        data: { meta: mergeMeta(raw, { isAdmin: on(d, 'admin') }) as Prisma.InputJsonObject }
      })
  ),
  setActive: change(
    (d) => (on(d, 'active') ? 'activate' : 'deactivate'),
    // deactivating ends the user's sessions on their next request (the hook checks authorised)
    (tx, id, d) => tx.userTable.update({ where: { id }, data: { authorised: on(d, 'active') } })
  ),
  resetPassword: change(
    () => 'password',
    async (tx, id, d) => {
      const password = d.get('password')?.toString()
      const problem = passwordError(password)
      if (problem) return problem
      // a new hash changes the session's password version, so the user is signed out everywhere
      await tx.userTable.update({
        where: { id },
        data: { userPassword: await bcrypt.hash(password as string, 10) }
      })
      return null
    }
  ),
  rename: change(
    () => 'rename',
    (tx, id, d) => {
      const displayName = d.get('displayName')?.toString().trim()
      if (!displayName || displayName.length > 100) {
        return 'กรุณากรอกชื่อที่แสดง (ไม่เกิน 100 ตัวอักษร)'
      }
      return tx.userTable.update({ where: { id }, data: { displayName } })
    }
  )
} satisfies Actions
