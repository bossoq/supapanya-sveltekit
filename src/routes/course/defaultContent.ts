// Shown when no course page has been published yet; the first save from the editor replaces it.
import type { JSONContent } from '@tiptap/core'

export const defaultContent: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: {
        textAlign: 'left',
        level: 1
      },
      content: [
        {
          type: 'text',
          text: 'คอร์สปิดเทอม 2563'
        }
      ]
    },
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            {
              type: 'tableCell',
              attrs: {
                colspan: 1,
                rowspan: 1,
                colwidth: null
              },
              content: [
                {
                  type: 'heading',
                  attrs: {
                    textAlign: 'left',
                    level: 2
                  },
                  content: [
                    {
                      type: 'text',
                      text: 'คอร์สสอบเข้า ม.1'
                    }
                  ]
                },
                {
                  type: 'image',
                  attrs: {
                    src: 'https://ceoyctjctahurvmlupfh.supabase.in/storage/v1/object/public/supapanya-assets/course-images/Page Post 048-summer-Course63_3.jpg',
                    alt: null,
                    title: null,
                    aspect: '2/3'
                  }
                }
              ]
            },
            {
              type: 'tableCell',
              attrs: {
                colspan: 1,
                rowspan: 1,
                colwidth: null
              },
              content: [
                {
                  type: 'heading',
                  attrs: {
                    textAlign: 'left',
                    level: 2
                  },
                  content: [
                    {
                      type: 'text',
                      text: 'คอร์สเสริมทักษะ (ประถม)'
                    }
                  ]
                },
                {
                  type: 'image',
                  attrs: {
                    src: 'https://ceoyctjctahurvmlupfh.supabase.in/storage/v1/object/public/supapanya-assets/course-images/Page%20Post%20049-summer-Course63_4.jpg',
                    alt: null,
                    title: null,
                    aspect: '2/3'
                  }
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
