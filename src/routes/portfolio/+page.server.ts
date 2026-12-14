import { VOD_SIGNING_SECRET } from '$app/env/private'
import { prisma } from '#lib/server/db.js'
import { signVodBaseUrl } from '#lib/server/vodSign.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async () => {
  const videos = await prisma.videoTable.findMany({
    select: {
      id: true,
      name: true,
      baseUrl: true,
      fileType: true
    },
    orderBy: {
      id: 'asc'
    },
    where: {
      type: 'portfolio',
      allowAll: true
    }
  })
  return {
    props: {
      videos: videos.map((video) => {
        return {
          seo: { title: 'ความสำเร็จของเรา' },
          id: Number(video.id),
          title: video.name,
          url: signVodBaseUrl(video.baseUrl, VOD_SIGNING_SECRET),
          fileType: video.fileType
        }
      })
    }
  }
}
