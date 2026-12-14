import type { JSONContent } from '@tiptap/core'
import { prisma } from './db.js'

/**
 * The course and review pages keep one published row each. Archive the current one and publish
 * the new content in one transaction, so a failure can't leave the page with nothing published.
 */
export const replacePublishedPage = (
  postType: 'course' | 'review',
  postContent: JSONContent,
  authorId: number
) =>
  prisma.$transaction(async (tx) => {
    await tx.postTable.updateMany({
      where: { postType, postStatus: 'publish' },
      data: { postStatus: 'archived' }
    })
    return tx.postTable.create({
      data: {
        authorId,
        modifiedBy: authorId,
        postTitle: postType === 'course' ? 'Course' : 'Review',
        postContent,
        postStatus: 'publish',
        postLink: postType,
        postType
      },
      select: { postContent: true }
    })
  })
