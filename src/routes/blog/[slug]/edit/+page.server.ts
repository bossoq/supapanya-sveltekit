import { error, redirect } from '@sveltejs/kit'
import { prisma } from '#lib/server/db.js'
import { parseId } from '#lib/server/validate.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals, params }) => {
  if (!locals.user) {
    redirect(302, `/login?redirectTo=${encodeURIComponent(`/blog/${params.slug}/edit`)}`)
  }
  if (!locals.user.meta.isAdmin) {
    error(403, 'ไม่มีสิทธิ์เข้าถึงหน้านี้')
  }
  // the edit URL carries the post id, not its slug
  const id = parseId(params.slug)
  if (id === null) {
    error(404, 'Not found')
  }
  const blog = await prisma.postTable.findFirst({
    select: {
      id: true,
      postDate: true,
      postTitle: true,
      postContent: true,
      postExcerpt: true,
      postLink: true,
      postPicture: true
    },
    // archived posts are gone from the site; editing one would publish it again
    where: { id, postType: 'blog', postStatus: 'publish' }
  })
  if (!blog) {
    error(404, 'Not found')
  }
  return {
    props: {
      blog: {
        id: Number(blog.id),
        postDate: blog.postDate,
        postTitle: blog.postTitle,
        postContent: blog.postContent,
        postExcerpt: blog.postExcerpt,
        postLink: blog.postLink,
        postPicture: blog.postPicture
      }
    },
    user: locals.user
  }
}
