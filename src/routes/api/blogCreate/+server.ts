import { prisma } from '#lib/server/db.js'
import {
  badRequest,
  isSlug,
  isUniqueViolation,
  parseBlogInput,
  readJson
} from '#lib/server/validate.js'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ success: false, message: 'ไม่มีสิทธิ์ทำรายการนี้' }, { status: 403 })
  }

  const parsed = parseBlogInput(await readJson(request), { requireId: false })
  if (!parsed.ok) return badRequest(parsed.error)
  const payload = parsed.value
  if (!isSlug(payload.postLink)) return badRequest('Invalid link: use a-z, 0-9 and -')

  const taken = await prisma.postTable.findFirst({
    where: { postType: 'blog', postStatus: 'publish', postLink: payload.postLink },
    select: { id: true }
  })
  if (taken) {
    return Response.json({ success: false, message: 'Link already in use' }, { status: 409 })
  }

  try {
    const blog = await prisma.postTable.create({
      data: {
        authorId: user.id,
        modifiedBy: user.id,
        postDate: payload.postDate,
        postTitle: payload.postTitle,
        postContent: payload.postContent,
        postExcerpt: payload.postExcerpt,
        postStatus: 'publish',
        postLink: payload.postLink,
        postPicture: payload.postPicture,
        postType: 'blog'
      },
      select: {
        id: true,
        postDate: true,
        postTitle: true,
        postContent: true,
        postExcerpt: true,
        postLink: true,
        postPicture: true
      }
    })
    return Response.json(
      { success: true, message: 'Blog created', blog: { ...blog, id: Number(blog.id) } },
      { status: 201 }
    )
  } catch (e) {
    if (isUniqueViolation(e)) {
      return Response.json({ success: false, message: 'Link already in use' }, { status: 409 })
    }
    throw e
  }
}
