import { prisma } from '#lib/server/db.js'
import { badRequest, parseIdInput, readJson } from '#lib/server/validate.js'
import type { RequestHandler } from './$types'

export const DELETE: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ success: false, message: 'ไม่มีสิทธิ์ทำรายการนี้' }, { status: 403 })
  }

  const parsed = parseIdInput(await readJson(request))
  if (!parsed.ok) return badRequest(parsed.error)

  // archive, not delete; only blog posts, so a course or review row can't be archived here
  const { count } = await prisma.postTable.updateMany({
    data: {
      postStatus: 'archived',
      postModified: new Date(),
      modifiedBy: user.id
    },
    where: { id: parsed.value.id, postType: 'blog' }
  })
  if (count === 0) {
    return Response.json({ success: false, message: 'Not found' }, { status: 404 })
  }
  return Response.json({ success: true, message: 'Blog deleted' })
}
