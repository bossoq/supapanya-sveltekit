import { redirect } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { visibleConferences } from '#lib/server/meet.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  const user = locals.user
  if (!user) redirect(302, '/login?redirectTo=%2Flive')

  const studentsQuery = user.meta.isAdmin
    ? prisma.userTable.findMany({
        where: { authorised: true, meta: { path: ['isAdmin'], equals: false } },
        orderBy: { displayName: 'asc' },
        select: { id: true, displayName: true }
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
  const students = (await studentsQuery).map((s) => ({
    id: Number(s.id),
    displayName: s.displayName
  }))
  return { user, conferences, students, meetError }
}
