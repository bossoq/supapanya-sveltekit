import { describe, expect, it } from 'vitest'
import {
  hasInlineImage,
  INLINE_IMAGE_ERROR,
  isSlug,
  isTipTapDoc,
  isUniqueViolation,
  parseBlogInput,
  parseClassroomInput,
  parseContentInput,
  parseId,
  parseIdInput,
  parseVideoInput
} from './validate.js'

const doc = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }]
}
const blog = {
  id: 3,
  postDate: '2026-12-14T10:00:00.000Z',
  postTitle: ' Title ',
  postContent: doc,
  postExcerpt: '',
  postLink: 'my-post',
  postPicture: 'https://images.supapanya.com/abc.webp'
}

describe('parseId', () => {
  it.each([
    [1, 1],
    ['42', 42]
  ])('accepts %s', (input, expected) => expect(parseId(input)).toBe(expected))
  it.each([0, -1, 1.5, '1e3', '12a', '', null, {}, Number.MAX_SAFE_INTEGER + 1, ' 1'])(
    'rejects %s',
    (input) => expect(parseId(input)).toBeNull()
  )
  it('parseIdInput wraps it', () => {
    expect(parseIdInput({ id: '5' })).toEqual({ ok: true, value: { id: 5 } })
    expect(parseIdInput({ id: { gt: 0 } }).ok).toBe(false)
  })
})

describe('isSlug', () => {
  it('allows lowercase letters, digits and hyphens only', () => {
    expect(isSlug('math-m4-2026')).toBe(true)
    expect(isSlug('Math')).toBe(false)
    expect(isSlug('a/b')).toBe(false)
    expect(isSlug('ภาษาไทย')).toBe(false)
    expect(isSlug('')).toBe(false)
    expect(isSlug('new')).toBe(false)
  })
})

describe('isTipTapDoc', () => {
  it('accepts a document', () => expect(isTipTapDoc(doc)).toBe(true))
  it('rejects other shapes', () => {
    expect(isTipTapDoc({ type: 'paragraph' })).toBe(false)
    expect(isTipTapDoc({ type: 'doc', content: 'x' })).toBe(false)
    expect(isTipTapDoc({ type: 'doc', content: [{ text: 'no type' }] })).toBe(false)
    expect(isTipTapDoc({ type: 'doc', content: [{ type: 'image', attrs: 'x' }] })).toBe(false)
    expect(isTipTapDoc('doc')).toBe(false)
  })
  it('rejects absurdly deep nesting', () => {
    let node: Record<string, unknown> = { type: 'text', text: 'x' }
    for (let i = 0; i < 100; i++) node = { type: 'blockquote', content: [node] }
    expect(isTipTapDoc({ type: 'doc', content: [node] })).toBe(false)
  })
})

describe('parseBlogInput', () => {
  it('normalises a valid post', () => {
    const parsed = parseBlogInput({ blog }, { requireId: true })
    expect(parsed).toEqual({
      ok: true,
      value: {
        id: 3,
        postDate: new Date(blog.postDate),
        postTitle: 'Title',
        postContent: doc,
        postExcerpt: null,
        postLink: 'my-post',
        postPicture: 'https://images.supapanya.com/abc.webp'
      }
    })
  })
  it('allows no id when creating', () => {
    const parsed = parseBlogInput({ blog: { ...blog, id: undefined } }, { requireId: false })
    expect(parsed.ok && parsed.value.id).toBeNull()
  })
  it.each([
    ['id', { id: 'abc' }],
    ['date', { postDate: 'not a date' }],
    ['title', { postTitle: '   ' }],
    ['content', { postContent: { type: 'paragraph' } }],
    ['link', { postLink: '' }],
    ['picture', { postPicture: 'javascript:alert(1)' }]
  ])('rejects a bad %s', (_name, patch) => {
    expect(parseBlogInput({ blog: { ...blog, ...patch } }, { requireId: true }).ok).toBe(false)
  })
  it('clears an empty picture', () => {
    const parsed = parseBlogInput({ blog: { ...blog, postPicture: '' } }, { requireId: true })
    expect(parsed.ok && parsed.value.postPicture).toBeNull()
  })
  it('rejects a missing body', () => {
    expect(parseBlogInput(undefined, { requireId: false }).ok).toBe(false)
  })
})

describe('parseContentInput', () => {
  it('ignores a client-sent authorId', () => {
    expect(parseContentInput({ authorId: 1, postContent: doc })).toEqual({
      ok: true,
      value: { postContent: doc }
    })
    expect(parseContentInput({ postContent: null }).ok).toBe(false)
  })
})

describe('inline images', () => {
  const withImage = (src: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'image', attrs: { src } }] }]
  })

  it('finds data: images at any depth', () => {
    expect(hasInlineImage(withImage('data:image/png;base64,AAAA'))).toBe(true)
    expect(hasInlineImage(withImage(' DATA:image/png;base64,AAAA'))).toBe(true)
    expect(hasInlineImage(withImage('https://images.supapanya.com/a.webp'))).toBe(false)
    expect(hasInlineImage(doc)).toBe(false)
  })

  it('refuses to save them, with a message the editor can show', () => {
    const inline = withImage('data:image/png;base64,AAAA')
    expect(parseBlogInput({ blog: { ...blog, postContent: inline } }, { requireId: true })).toEqual(
      {
        ok: false,
        error: INLINE_IMAGE_ERROR
      }
    )
    expect(parseContentInput({ postContent: inline })).toEqual({
      ok: false,
      error: INLINE_IMAGE_ERROR
    })
  })
})

describe('parseClassroomInput', () => {
  it('trims the name and de-duplicates participants', () => {
    expect(parseClassroomInput({ className: ' M4 ', participants: [3, '3', 5] })).toEqual({
      ok: true,
      value: { className: 'M4', participants: [3, 5] }
    })
  })
  it.each([
    { className: '', participants: [1] },
    { className: 'M4', participants: [] },
    { className: 'M4', participants: [1, 'x'] },
    { className: 'M4', participants: 'all' },
    null
  ])('rejects %j', (body) => expect(parseClassroomInput(body).ok).toBe(false))
})

describe('isUniqueViolation', () => {
  it('matches Prisma P2002 only', () => {
    expect(isUniqueViolation(Object.assign(new Error('x'), { code: 'P2002' }))).toBe(true)
    expect(isUniqueViolation(new Error('x'))).toBe(false)
  })
})

describe('parseVideoInput', () => {
  const video = {
    name: ' M4 บทที่ 1 ',
    baseUrl: ' https://vod.supapanya.com/M4-01-HLS/ ',
    fileType: 'hls',
    allowAll: null
  }

  it('trims, drops trailing slashes, upper-cases the type and reads the checkbox', () => {
    expect(parseVideoInput(video)).toEqual({
      ok: true,
      value: {
        name: 'M4 บทที่ 1',
        baseUrl: 'https://vod.supapanya.com/M4-01-HLS',
        fileType: 'HLS',
        allowAll: false
      }
    })
    expect(parseVideoInput({ ...video, allowAll: 'on' })).toMatchObject({
      value: { allowAll: true }
    })
  })

  it.each([
    ['empty name', { name: '  ' }],
    ['long name', { name: 'x'.repeat(201) }],
    ['missing name', { name: null }],
    ['not a URL', { baseUrl: 'M4-01-HLS' }],
    ['other scheme', { baseUrl: 'javascript:alert(1)' }],
    ['query string', { baseUrl: 'https://vod.supapanya.com/a?x=1' }],
    ['fragment', { baseUrl: 'https://vod.supapanya.com/a#x' }],
    ['unknown type', { fileType: 'DASH' }],
    ['missing type', { fileType: null }]
  ])('rejects %s', (_, change) => {
    expect(parseVideoInput({ ...video, ...change }).ok).toBe(false)
  })
})
