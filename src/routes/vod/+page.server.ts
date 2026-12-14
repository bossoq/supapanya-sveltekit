import { redirect } from '@sveltejs/kit'
import { VOD_SIGNING_SECRET } from '$app/env/private'
import { prisma } from '#lib/server/db.js'
import { signVodBaseUrl } from '#lib/server/vodSign.js'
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
        url: signVodBaseUrl(video.baseUrl, VOD_SIGNING_SECRET),
        fileType: video.fileType
      }))
    }
  }
}
