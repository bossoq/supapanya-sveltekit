import { redirect } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { signVod } from '#lib/server/vod.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  const user = locals.user
  if (!user) {
    return redirect(302, '/login?redirectTo=%2Fvod')
  }

  const videos = await prisma.videoTable.findMany({
    select: {
      id: true,
      name: true,
      baseUrl: true,
      fileType: true
    },
    orderBy: { id: 'asc' },
    where: user.meta.isAdmin
      ? { type: 'vod' }
      : {
          type: 'vod',
          OR: [{ allowAll: true }, { videoAccess: { some: { userId: user.id } } }]
        }
  })
  return {
    user,
    props: {
      videos: videos.map((video) => ({
        id: Number(video.id),
        title: video.name,
        url: signVod(video.baseUrl),
        fileType: video.fileType
      }))
    }
  }
}
