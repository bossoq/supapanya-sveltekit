import { redirect } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { visibleConferences } from '#lib/server/meet.js'
import { parseMeta } from '#lib/server/session.js'
import { studentOptions } from '#lib/conferences.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  const user = locals.user
  if (!user) redirect(302, '/login?redirectTo=%2Flive')

  const studentsQuery = user.meta.isAdmin
    ? prisma.userTable.findMany({
        // only students with live access can see a class they're invited to; admins are left out
        // below, since a meta without an isAdmin key means a student
        where: { authorised: true, meta: { path: ['live'], equals: true } },
        orderBy: { displayName: 'asc' },
        select: { id: true, displayName: true, userLogin: true, meta: true }
      })
    : Promise.resolve([])

  let conferences: Conference[] = []
  let meetError = false
  try {
    conferences = await visibleConferences(user)
  } catch (e) {
    console.error('live: listing conferences failed', e)
    meetError = true
  }
  const students = studentOptions(
    (await studentsQuery)
      .filter((s) => !parseMeta(s.meta).isAdmin)
      .map((s) => ({ id: Number(s.id), displayName: s.displayName, userLogin: s.userLogin }))
  )
  return { user, conferences, students, meetError }
}
