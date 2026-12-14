import type { JSONContent } from '@tiptap/core'
import { prisma } from '#lib/server/db.js'
import { renderContent } from '#lib/server/renderContent.js'
import { defaultContent } from './defaultContent.js'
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
  const content = (course?.postContent as JSONContent | null | undefined) ?? defaultContent
  return {
    seo: { title: 'คอร์สเรียน' },
    html: renderContent(content),
    // the JSON is only needed to open the editor
    content: locals.user?.meta.isAdmin ? content : null,
    user: locals.user
  }
}
