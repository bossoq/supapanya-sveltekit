// Shown when no review page has been published yet; the first save from the editor replaces it.
import type { JSONContent } from '@tiptap/core'

export const defaultContent: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: {
        level: 1,
        textAlign: 'left'
      },
      content: [
        {
          text: 'รีวิวจากผู้ปกครอง',
          type: 'text'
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
                  type: 'image',
                  attrs: {
                    alt: null,
                    src: 'https://ceoyctjctahurvmlupfh.supabase.in/storage/v1/object/public/supapanya-assets/review-images/001-1.jpg',
                    title: null,
                    aspect: null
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
                  type: 'image',
                  attrs: {
                    alt: null,
                    src: 'https://ceoyctjctahurvmlupfh.supabase.in/storage/v1/object/public/supapanya-assets/review-images/001-2.jpg',
                    title: null,
                    aspect: null
                  }
                }
              ]
            }
          ]
        }
      ]
    },
    {
      type: 'blockquote',
      content: [
        {
          type: 'heading',
          attrs: {
            level: 2,
            textAlign: 'left'
          },
          content: [
            {
              text: '“ทางสถาบันศุภปัญญา ไอ.เค. ขอขอบพระคุณคุณแม่น้องเนม (ด.ช.พีระวิชญ์ สังข์กลม) เป็นอย่างสูง ที่ให้ความไว้วางใจในสถาบันฯ ในการสนับสนุน อบรมสั่งสอน ทั้งด้านวิชาการ และด้านสังคม เพื่อให้น้องเนมเป็นทั้งคนเก่ง และคนดี ทั้งในครอบครัว โรงเรียน และประเทศ”',
              type: 'text',
              marks: [
                {
                  type: 'bold'
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
