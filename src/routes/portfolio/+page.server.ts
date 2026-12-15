import { prisma } from '#lib/server/db.js'
import { signVod } from '#lib/server/vod.js'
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
    seo: { title: 'ความสำเร็จของเรา' },
    props: {
      videos: videos.map((video) => {
        return {
          id: Number(video.id),
          title: video.name,
          url: signVod(video.baseUrl),
          fileType: video.fileType
        }
      })
    }
  }
}
