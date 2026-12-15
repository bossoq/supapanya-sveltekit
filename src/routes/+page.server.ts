import { prisma } from '#lib/server/db.js'
import { isDatabaseUnavailable } from '#lib/server/dbErrors.js'
import { vodFolder } from '#lib/server/vod.js'
import type { PageServerLoad } from './$types'

// The landing page only needs the three latest article titles from the database, so an outage
// leaves that list out instead of turning the whole page into the outage page.
const latestPosts = async () => {
  try {
    return await prisma.postTable.findMany({
      select: {
        id: true,
        postTitle: true,
        postLink: true,
        postPicture: true
      },
      orderBy: {
        id: 'desc'
      },
      where: {
        postType: 'blog',
        postStatus: 'publish'
      },
      take: 3
    })
  } catch (e) {
    if (!isDatabaseUnavailable(e)) throw e
    console.error('home: latest posts unavailable', e)
    return []
  }
}

export const load: PageServerLoad = async () => {
  const posts = await latestPosts()
  return {
    props: {
      // signed like every other video, so nginx needn't exempt the promo folders
      promo: {
        intro: vodFolder('NewNormal_Promote-FullHD'),
        studytips: vodFolder('Factorial-ForHLS+Dash'),
        portfolio: vodFolder('M4-20-HLSNew')
      },
      posts: posts.map((post) => {
        return {
          id: Number(post.id),
          title: post.postTitle,
          link: post.postLink,
          picture: post.postPicture
        }
      })
    }
  }
}
