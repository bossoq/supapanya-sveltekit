import { prisma } from '#lib/server/db.js'
import {
  badRequest,
  isSlug,
  isUniqueViolation,
  parseIdInput,
  readJson
} from '#lib/server/validate.js'
import type { RequestHandler } from './$types'

/**
 * Publishes an archived (deleted) blog post again, optionally under a new link when another
 * published post has taken its old one.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ success: false, message: 'ไม่มีสิทธิ์ทำรายการนี้' }, { status: 403 })
  }

  const body = await readJson(request)
  const parsed = parseIdInput(body)
  if (!parsed.ok) return badRequest(parsed.error)
  const newLink =
    typeof body === 'object' && body !== null && 'postLink' in body ? body.postLink : undefined
  if (newLink !== undefined && !isSlug(newLink)) {
    return badRequest('Invalid link: use a-z, 0-9 and -')
  }

  try {
    const { count } = await prisma.postTable.updateMany({
      data: {
        postStatus: 'publish',
        ...(newLink === undefined ? {} : { postLink: newLink }),
        postModified: new Date(),
        modifiedBy: user.id
      },
      where: { id: parsed.value.id, postType: 'blog', postStatus: 'archived' }
    })
    if (count === 0) {
      return Response.json({ success: false, message: 'Not found' }, { status: 404 })
    }
  } catch (e) {
    // the partial unique index: a published post already uses this link
    if (isUniqueViolation(e)) {
      return Response.json({ success: false, message: 'Link already in use' }, { status: 409 })
    }
    throw e
  }
  return Response.json({ success: true, message: 'Blog restored' })
}
