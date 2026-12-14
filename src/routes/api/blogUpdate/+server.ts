import { prisma } from '#lib/server/db.js'
import { badRequest, isSlug, parseBlogInput, readJson } from '#lib/server/validate.js'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ success: false, message: 'ไม่มีสิทธิ์ทำรายการนี้' }, { status: 403 })
  }

  const parsed = parseBlogInput(await readJson(request), { requireId: true })
  if (!parsed.ok) return badRequest(parsed.error)
  const payload = parsed.value
  const id = payload.id as number

  const current = await prisma.postTable.findFirst({
    where: { id, postType: 'blog' },
    select: { postLink: true }
  })
  if (!current) {
    return Response.json({ success: false, message: 'Not found' }, { status: 404 })
  }
  // a post may keep a legacy slug it already has; a new slug must be lowercase a-z, 0-9 and -
  if (payload.postLink !== current.postLink && !isSlug(payload.postLink)) {
    return badRequest('Invalid link: use a-z, 0-9 and -')
  }
  const taken = await prisma.postTable.findFirst({
    where: {
      postType: 'blog',
      postStatus: 'publish',
      postLink: payload.postLink,
      NOT: { id }
    },
    select: { id: true }
  })
  if (taken) {
    return Response.json({ success: false, message: 'Link already in use' }, { status: 409 })
  }

  const blog = await prisma.postTable.update({
    data: {
      postDate: payload.postDate,
      postTitle: payload.postTitle,
      postContent: payload.postContent,
      postExcerpt: payload.postExcerpt,
      postStatus: 'publish',
      postLink: payload.postLink,
      postPicture: payload.postPicture,
      postModified: new Date(),
      modifiedBy: user.id
    },
    where: { id },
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
  return Response.json({
    success: true,
    message: 'Blog updated',
    blog: { ...blog, id: Number(blog.id) }
  })
}
