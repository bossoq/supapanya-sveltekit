// Turns stored TipTap JSON into HTML on the server, so public pages ship neither ProseMirror nor
// the extensions to the browser. Admins still get the editor (TipTap.svelte), loaded on demand.
// Serialized with zeed-dom (as @tiptap/html v2 did), so no full DOM implementation is needed.
import { getSchema, mergeAttributes, type Extensions, type JSONContent } from '@tiptap/core'
import { DOMSerializer, Node } from '@tiptap/pm/model'
import { createHTMLDocument } from 'zeed-dom'
import StarterKit from '@tiptap/starter-kit'
import Heading from '@tiptap/extension-heading'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import TextAlign from '@tiptap/extension-text-align'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'

// only ratios such as "16/9" become a class; anything else in the attribute is dropped
const aspectClass = (aspect: unknown) =>
  typeof aspect === 'string' && /^\d{1,4}\/\d{1,4}$/.test(aspect) ? `aspect-[${aspect}]` : ''

const extensions: Extensions = [
  StarterKit.configure({
    codeBlock: false,
    heading: false,
    link: false,
    underline: false,
    trailingNode: false,
    paragraph: {
      HTMLAttributes: {
        class: 'w-full text-lg md:text-xl py-2'
      }
    },
    orderedList: {
      HTMLAttributes: {
        class: 'w-full text-lg md:text-xl list-decimal font-bold pl-9 md:pl-10'
      }
    },
    bulletList: {
      HTMLAttributes: {
        class: 'w-full text-lg md:text-xl list-disc font-bold pl-9 md:pl-10'
      }
    },
    blockquote: {
      HTMLAttributes: {
        class: 'w-full italic'
      }
    },
    horizontalRule: {
      HTMLAttributes: {
        class: 'w-full border-t-2 border-gray-800 my-4'
      }
    }
  }),
  Heading.extend({
    renderHTML({ node, HTMLAttributes }) {
      const level = this.options.levels.includes(node.attrs.level)
        ? node.attrs.level
        : this.options.levels[0]
      const classes: { [index: number]: string } = {
        1: 'w-full text-2xl md:text-4xl text-gray-800 font-bold py-2',
        2: 'w-full text-xl md:text-3xl text-gray-800 font-semibold py-2'
      }
      return [
        `h${level}`,
        mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
          class: `${classes[level]}`
        }),
        0
      ]
    }
  }).configure({
    levels: [1, 2]
  }),
  Underline,
  Link.configure({
    openOnClick: false,
    autolink: true,
    defaultProtocol: 'https://',
    HTMLAttributes: {
      class: 'text-[#485fc7] hover:text-[unset]'
    }
  }),
  Image.extend({
    addAttributes() {
      return {
        src: {
          default: null
        },
        alt: {
          default: null
        },
        title: {
          default: null
        },
        aspect: {
          default: null
        }
      }
    },
    renderHTML({ node, HTMLAttributes }) {
      const { aspect: _aspect, ...attrs } = HTMLAttributes
      return [
        'img',
        mergeAttributes(this.options.HTMLAttributes, attrs, {
          class: aspectClass(node.attrs.aspect)
        })
      ]
    }
  }).configure({
    // saves refuse inline (data:) images (hasInlineImage in validate.ts); none are stored
    allowBase64: false,
    HTMLAttributes: {
      class: 'object-cover',
      // articles can be long; images below the fold load as the reader gets to them
      loading: 'lazy',
      decoding: 'async'
    }
  }),
  TextAlign.configure({
    types: ['heading', 'paragraph']
  }),
  Table.configure({
    resizable: false,
    HTMLAttributes: {
      class: 'table-fixed border-separate border-spacing-x-4 -mx-4'
    }
  }),
  TableHeader,
  TableRow,
  TableCell.configure({
    HTMLAttributes: {
      class: 'w-full md:w-1/2 table-row md:table-cell align-top'
    }
  })
]

const schema = getSchema(extensions)
const serializer = DOMSerializer.fromSchema(schema)

export const CONTENT_ERROR_HTML =
  '<p class="w-full text-lg py-2 text-gray-500">ไม่สามารถแสดงเนื้อหานี้ได้</p>'

/**
 * HTML for a stored TipTap document. A post that doesn't fit the schema (an unknown node type,
 * say) shows a notice instead of failing the whole page.
 */
export const renderContent = (doc: unknown): string => {
  try {
    const fragment = serializer.serializeFragment(
      Node.fromJSON(schema, doc as JSONContent).content,
      { document: createHTMLDocument() as unknown as Document }
    ) as unknown as ReturnType<typeof createHTMLDocument>
    return fragment.render()
  } catch (e) {
    console.error('renderContent: cannot render content', e)
    return CONTENT_ERROR_HTML
  }
}
