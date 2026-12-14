import { visibleConferences } from '#lib/server/meet.js'
import type { RequestHandler } from './$types'

export const GET: RequestHandler = async ({ locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  try {
    return Response.json({ success: true, conferences: await visibleConferences(user) })
  } catch (e) {
    console.error('listClassrooms failed', e)
    return Response.json({ success: false, message: 'Meet unavailable' }, { status: 502 })
  }
}
