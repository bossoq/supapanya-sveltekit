import { error, fail } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { isForeignKeyViolation, parseId, parseVideoInput } from '#lib/server/validate.js'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) error(401, 'Unauthorized')
  if (!locals.user.meta.isAdmin) error(403, 'ไม่มีสิทธิ์เข้าถึงหน้านี้')

  const [videos, users] = await Promise.all([
    prisma.videoTable.findMany({
      where: { type: 'vod' },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        baseUrl: true,
        fileType: true,
        allowAll: true,
        videoAccess: {
          select: {
            userId: true,
            user: { select: { displayName: true, userLogin: true } }
          }
        }
      }
    }),
    prisma.userTable.findMany({
      orderBy: { displayName: 'asc' },
      select: { id: true, displayName: true, userLogin: true }
    })
  ])

  return {
    videos: videos.map((v) => ({
      id: Number(v.id),
      name: v.name,
      baseUrl: v.baseUrl,
      fileType: v.fileType,
      allowAll: v.allowAll,
      videoAccess: v.videoAccess.map((a) => ({
        userId: Number(a.userId),
        displayName: a.user.displayName,
        userLogin: a.user.userLogin
      }))
    })),
    users: users.map((u) => ({
      id: Number(u.id),
      displayName: u.displayName,
      userLogin: u.userLogin
    }))
  }
}

const forbidden = () => fail(403, { message: 'ไม่มีสิทธิ์ทำรายการนี้' })
const badInput = (message: string) => fail(400, { message })
const videoNotFound = () => fail(404, { message: 'ไม่พบวิดีโอนี้ อาจถูกลบไปแล้ว' })

const videoFields = (data: FormData) =>
  parseVideoInput({
    name: data.get('name'),
    baseUrl: data.get('baseUrl'),
    fileType: data.get('fileType'),
    allowAll: data.get('allowAll')
  })

export const actions = {
  update: async ({ locals, request }) => {
    if (!locals.user?.meta.isAdmin) return forbidden()

    const data = await request.formData()
    const id = parseId(data.get('id'))
    if (id === null) return badInput('Invalid id')
    const video = videoFields(data)
    if (!video.ok) return badInput(video.error)

    // only lesson videos: studytips and portfolio rows aren't managed here, so an id from those
    // lists is "not found" rather than silently renamed (and, with allowAll unchecked, hidden)
    const { count } = await prisma.videoTable.updateMany({
      where: { id: BigInt(id), type: 'vod' },
      data: video.value
    })
    if (count === 0) return videoNotFound()
    return { success: true }
  },

  delete: async ({ locals, request }) => {
    if (!locals.user?.meta.isAdmin) return forbidden()

    const id = parseId((await request.formData()).get('id'))
    if (id === null) return badInput('Invalid id')

    // lesson videos only, as above; videoAccess rows go with it (ON DELETE CASCADE)
    const { count } = await prisma.videoTable.deleteMany({ where: { id: BigInt(id), type: 'vod' } })
    if (count === 0) return videoNotFound()
    return { success: true }
  },

  create: async ({ locals, request }) => {
    if (!locals.user?.meta.isAdmin) return forbidden()

    const data = await request.formData()
    const video = videoFields(data)
    if (!video.ok) return badInput(video.error)
    const userIds = data.getAll('userId').map(parseId)
    if (userIds.some((id) => id === null)) return badInput('Invalid user id')

    // the video and its access list are saved together or not at all
    try {
      await prisma.$transaction(async (tx) => {
        const created = await tx.videoTable.create({ data: { ...video.value, type: 'vod' } })
        if (!video.value.allowAll && userIds.length > 0) {
          await tx.videoAccess.createMany({
            data: [...new Set(userIds as number[])].map((userId) => ({
              videoId: created.id,
              userId: BigInt(userId)
            }))
          })
        }
      })
    } catch (e) {
      if (isForeignKeyViolation(e)) return badInput('ไม่พบผู้ใช้บางคนที่เลือก')
      throw e
    }
    return { success: true }
  },

  addAccess: async ({ locals, request }) => {
    if (!locals.user?.meta.isAdmin) return forbidden()

    const data = await request.formData()
    const videoId = parseId(data.get('videoId'))
    const userId = parseId(data.get('userId'))
    if (videoId === null || userId === null) return badInput('Invalid video or user id')

    try {
      await prisma.videoAccess.upsert({
        where: { videoId_userId: { videoId: BigInt(videoId), userId: BigInt(userId) } },
        create: { videoId: BigInt(videoId), userId: BigInt(userId) },
        update: {}
      })
    } catch (e) {
      if (isForeignKeyViolation(e)) return fail(404, { message: 'ไม่พบวิดีโอหรือผู้ใช้นี้' })
      throw e
    }
    return { success: true }
  },

  removeAccess: async ({ locals, request }) => {
    if (!locals.user?.meta.isAdmin) return forbidden()

    const data = await request.formData()
    const videoId = parseId(data.get('videoId'))
    const userId = parseId(data.get('userId'))
    if (videoId === null || userId === null) return badInput('Invalid video or user id')

    await prisma.videoAccess.deleteMany({
      where: { videoId: BigInt(videoId), userId: BigInt(userId) }
    })
    return { success: true }
  }
} satisfies Actions
