import { replacePublishedPage } from '#lib/server/pages.js'
import { badRequest, parseContentInput, readJson } from '#lib/server/validate.js'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ success: false, message: 'ไม่มีสิทธิ์ทำรายการนี้' }, { status: 403 })
  }

  const parsed = parseContentInput(await readJson(request))
  if (!parsed.ok) return badRequest(parsed.error)

  const review = await replacePublishedPage('review', parsed.value.postContent, user.id)
  return Response.json({ success: true, message: 'Review updated', review })
}
