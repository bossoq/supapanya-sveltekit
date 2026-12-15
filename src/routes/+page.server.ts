import { prisma } from '#lib/server/db.js'
import { isDatabaseUnavailable } from '#lib/server/dbErrors.js'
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
