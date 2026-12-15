import bcrypt from 'bcryptjs'
import { error, fail } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { parseMeta, temporaryPasswordExpired } from '#lib/server/session.js'
import { parseId } from '#lib/server/validate.js'
import {
  displayNameError,
  mergeMeta,
  type UserChange,
  userChangeError
} from '#lib/server/userAdmin.js'
import { generatePassword } from '#lib/server/passwords.js'
import type { Credentials } from '#lib/credentials.js'
import { auditActionFor } from '#lib/audit.js'
import { recordAudit } from '#lib/server/audit.js'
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
      mustChangePassword: true,
      passwordIssuedAt: true,
      registeredDate: true
    }
  })
  // the latest entries of the admin audit log, newest first
  const audit = await prisma.adminAudit.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: {
      id: true,
      createdAt: true,
      action: true,
      detail: true,
      actor: { select: { displayName: true, userLogin: true } },
      target: { select: { displayName: true, userLogin: true } }
    }
  })
  return {
    audit: audit.map((a) => ({ ...a, id: Number(a.id) })),
    me: locals.user.id,
    users: users.map((u) => ({
      id: Number(u.id),
      userLogin: u.userLogin,
      displayName: u.displayName,
      meta: parseMeta(u.meta),
      authorised: u.authorised,
      mustChangePassword: u.mustChangePassword,
      // the generated password has run out; the user needs a new one from "reset password"
      passwordExpired: temporaryPasswordExpired(u),
      registeredDate: u.registeredDate
    }))
  }
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]
/** A change returns an error message, or `{ credentials }` to show the admin once */
type Apply = (
  tx: Tx,
  id: bigint,
  data: FormData,
  rawMeta: unknown
) => Promise<unknown> | string | null

const credentialsOf = (result: unknown): Credentials | undefined =>
  result && typeof result === 'object' && 'credentials' in result
    ? (result.credentials as Credentials)
    : undefined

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

    type Outcome = { status: number; message: string } | { credentials?: Credentials }
    const outcome = await prisma.$transaction(async (tx): Promise<Outcome> => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${USERS_LOCK})`
      const target = await tx.userTable.findUnique({
        where: { id },
        select: { id: true, meta: true, authorised: true, displayName: true }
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
      await recordAudit(tx, {
        actorId: actor.id,
        targetId: target.id,
        action: auditActionFor[what],
        detail:
          what === 'rename'
            ? { from: target.displayName, to: data.get('displayName')?.toString().trim() ?? '' }
            : undefined
      })
      return { credentials: credentialsOf(result) }
    })
    if ('status' in outcome) return fail(outcome.status, { id, message: outcome.message })
    return { id, success: true, credentials: outcome.credentials }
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
    async (tx, id) => {
      // generated like a new account's: shown to the admin once, and the user must replace it at
      // the next login, within 7 days. The new hash changes the password version, so every session ends.
      const password = generatePassword()
      const user = await tx.userTable.update({
        where: { id },
        data: {
          userPassword: await bcrypt.hash(password, 10),
          mustChangePassword: true,
          passwordIssuedAt: new Date()
        },
        select: { userLogin: true, displayName: true }
      })
      return {
        credentials: { displayName: user.displayName, username: user.userLogin, password }
      }
    }
  ),
  rename: change(
    () => 'rename',
    (tx, id, d) => {
      const displayName = d.get('displayName')?.toString().trim()
      return (
        displayNameError(displayName) ??
        tx.userTable.update({ where: { id }, data: { displayName: displayName as string } })
      )
    }
  )
} satisfies Actions
