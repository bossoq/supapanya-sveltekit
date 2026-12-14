import { error } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { renderContent } from '#lib/server/renderContent.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals, params }) => {
  if (!params.slug) {
    error(404, 'Not found')
  }
  const blog = await prisma.postTable.findFirst({
    select: {
      user: {
        select: {
          displayName: true
        }
      },
      postDate: true,
      postTitle: true,
      postExcerpt: true,
      postPicture: true,
      postContent: true
    },
    where: {
      postType: 'blog',
      postStatus: 'publish',
      postLink: params.slug
    },
    orderBy: {
      id: 'desc'
    }
  })
  if (!blog) {
    error(404, 'Not found')
  }
  const { postContent, ...article } = blog
  return {
    props: {
      blog: article
    },
    html: renderContent(postContent),
    user: locals.user,
    seo: {
      title: blog.postTitle,
      description: blog.postExcerpt || undefined,
      image: blog.postPicture || undefined,
      type: 'article',
      publishedTime: blog.postDate.toISOString(),
      canonical: `https://supapanya.com/blog/${encodeURIComponent(params.slug)}`
    } satisfies App.Seo
  }
}
