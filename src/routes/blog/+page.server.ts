import { prisma } from '#lib/server/db.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  const blogs = await prisma.postTable.findMany({
    select: {
      id: true,
      user: {
        select: {
          displayName: true
        }
      },
      postDate: true,
      postTitle: true,
      postExcerpt: true,
      postLink: true,
      postPicture: true
    },
    where: {
      postType: 'blog',
      postStatus: 'publish'
    },
    orderBy: {
      id: 'desc'
    }
  })
  return {
    seo: { title: 'บทความที่น่าสนใจ' },
    props: {
      blogs: blogs.map((blog) => ({
        ...blog,
        id: Number(blog.id)
      }))
    },
    user: locals.user
  }
}
