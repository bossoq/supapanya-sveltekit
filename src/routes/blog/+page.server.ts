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
  // deleted posts, for admins to restore; linkTaken when a published post now uses the link
  const publishedLinks = new Set(blogs.map((blog) => blog.postLink))
  const archived = locals.user?.meta.isAdmin
    ? await prisma.postTable.findMany({
        select: { id: true, postTitle: true, postLink: true, postModified: true },
        where: { postType: 'blog', postStatus: 'archived' },
        orderBy: { postModified: 'desc' }
      })
    : []
  return {
    seo: { title: 'บทความที่น่าสนใจ' },
    props: {
      blogs: blogs.map((blog) => ({
        ...blog,
        id: Number(blog.id)
      })),
      archived: archived.map((post) => ({
        id: Number(post.id),
        postTitle: post.postTitle,
        postLink: post.postLink,
        deletedAt: post.postModified,
        linkTaken: publishedLinks.has(post.postLink)
      }))
    },
    user: locals.user
  }
}
