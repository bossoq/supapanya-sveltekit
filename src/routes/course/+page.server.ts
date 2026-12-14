import { prisma } from '#lib/server/db.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals }) => {
  const course = await prisma.postTable.findFirst({
    select: {
      postContent: true
    },
    where: {
      postType: 'course',
      postStatus: 'publish'
    },
    orderBy: {
      id: 'desc'
    }
  })
  return {
    seo: { title: 'คอร์สเรียน' },
    props: {
      course: course?.postContent
    },
    user: locals.user
  }
}
