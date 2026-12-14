import { prisma } from '#lib/server/db.js'
import { badRequest, parseClassroomInput, readJson } from '#lib/server/validate.js'
import { createMeetAuth, createSpace, subscribeRecording } from '#lib/server/meet.js'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ success: false, message: 'ไม่มีสิทธิ์ทำรายการนี้' }, { status: 403 })
  }

  const parsed = parseClassroomInput(await readJson(request))
  if (!parsed.ok) return badRequest(parsed.error)
  const { className, participants } = parsed.value

  // only existing, active accounts can be invited
  const found = await prisma.userTable.count({
    where: { id: { in: participants }, authorised: true }
  })
  if (found !== participants.length) return badRequest('Unknown participants')

  const auth = createMeetAuth()
  let space
  try {
    space = await createSpace(auth)
  } catch (e) {
    console.error('createSpace failed', e)
    return Response.json({ success: false, message: 'Failed to create space' }, { status: 502 })
  }
  if (!space.name || !space.meetingUri) {
    return Response.json({ success: false, message: 'Failed to create space' }, { status: 502 })
  }
  // a missing recording subscription shouldn't stop the class; it's stored so it can be retried
  const subscribed = await subscribeRecording(auth, space.name).catch((e) => {
    console.error('subscribeRecording failed', e)
    return false
  })
  await prisma.videoProcess.create({
    data: { spaceName: space.name, subscribed, participants, teacherId: user.id, className }
  })
  return Response.json({ success: true, message: 'Space Created', meetingUri: space.meetingUri })
}
