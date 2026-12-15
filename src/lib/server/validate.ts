// Hand-written parsers for the JSON the API endpoints accept. No SvelteKit imports, so they can be
// unit tested. Each returns { ok: true, value } or { ok: false, error } with a message for a 400.
import type { JSONContent } from '@tiptap/core'

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

const ok = <T>(value: T): Parsed<T> => ({ ok: true, value })
const err = <T>(error: string): Parsed<T> => ({ ok: false, error })

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** A positive integer id given as a number or a string of digits, else null. */
export const parseId = (input: unknown): number | null => {
  const n =
    typeof input === 'number'
      ? input
      : typeof input === 'string' && /^\d+$/.test(input)
        ? +input
        : NaN
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

export const SLUG_PATTERN = /^[a-z0-9-]+$/
// /blog/new is the editor, so a post can't use it as its slug. A post already saved as 'new'
// (before this rule) can't be reached at /blog/new any more; rename it from its edit page.
const RESERVED_SLUGS = new Set(['new'])
export const isSlug = (s: unknown): s is string =>
  typeof s === 'string' &&
  s.length > 0 &&
  s.length <= 200 &&
  SLUG_PATTERN.test(s) &&
  !RESERVED_SLUGS.has(s)

const MAX_NODES = 20000
const MAX_DEPTH = 40

/** A TipTap document: { type: 'doc', content: [...] } with nodes that each have a string type. */
export const isTipTapDoc = (value: unknown): value is JSONContent => {
  if (!isObject(value) || value.type !== 'doc') return false
  let nodes = 0
  const walk = (node: unknown, depth: number): boolean => {
    if (!isObject(node) || typeof node.type !== 'string') return false
    if (++nodes > MAX_NODES || depth > MAX_DEPTH) return false
    if (node.attrs !== undefined && node.attrs !== null && !isObject(node.attrs)) return false
    if (node.text !== undefined && typeof node.text !== 'string') return false
    if (node.marks !== undefined) {
      if (!Array.isArray(node.marks)) return false
      if (!node.marks.every((m) => isObject(m) && typeof m.type === 'string')) return false
    }
    if (node.content === undefined) return true
    return Array.isArray(node.content) && node.content.every((c) => walk(c, depth + 1))
  }
  return walk(value, 0)
}

export const INLINE_IMAGE_ERROR =
  'มีรูปภาพที่วางมาจากที่อื่น (เช่น Word) ซึ่งบันทึกไม่ได้ กรุณาลบรูปนั้นแล้วอัปโหลดด้วยปุ่มรูปภาพ'

/**
 * True when an image node carries its picture inline (a data: URL), as pasting from Word or some
 * web pages does. Those bloat the post and can push a save past Vercel's 4.5 MB body limit, so
 * saves are refused; uploaded images are stored in R2 and referenced by URL.
 */
export const hasInlineImage = (doc: JSONContent): boolean => {
  const walk = (node: JSONContent): boolean =>
    (node.type === 'image' &&
      typeof node.attrs?.src === 'string' &&
      node.attrs.src.trim().toLowerCase().startsWith('data:')) ||
    (node.content ?? []).some(walk)
  return walk(doc)
}

const optionalText = (v: unknown, max: number): string | null | undefined => {
  if (v === null || v === undefined) return null
  if (typeof v !== 'string' || v.length > max) return undefined
  const t = v.trim()
  return t === '' ? null : t
}

/** An uploaded picture: an http(s) URL or a site path; '' or null clears it. */
const parsePicture = (v: unknown): string | null | undefined => {
  const s = optionalText(v, 2000)
  if (s === null || s === undefined) return s
  if (s.startsWith('/') && !s.startsWith('//')) return s
  try {
    const url = new URL(s)
    return url.protocol === 'https:' || url.protocol === 'http:' ? s : undefined
  } catch {
    return undefined
  }
}

export interface BlogInput {
  id: number | null
  postDate: Date
  postTitle: string
  postContent: JSONContent
  postExcerpt: string | null
  postLink: string
  postPicture: string | null
}

/**
 * The blog object sent by the editor. The slug is only checked for shape here; whether it is
 * free (or the post's own legacy slug) needs the database, so the endpoint checks that.
 */
export const parseBlogInput = (body: unknown, { requireId }: { requireId: boolean }) => {
  const blog = isObject(body) && isObject(body.blog) ? body.blog : null
  if (!blog) return err<BlogInput>('Missing blog')

  const id = blog.id === undefined || blog.id === null ? null : parseId(blog.id)
  if (requireId && id === null) return err<BlogInput>('Invalid id')

  const postDate =
    typeof blog.postDate === 'string' || typeof blog.postDate === 'number'
      ? new Date(blog.postDate)
      : null
  if (!postDate || Number.isNaN(postDate.getTime())) return err<BlogInput>('Invalid date')

  const postTitle = typeof blog.postTitle === 'string' ? blog.postTitle.trim() : ''
  if (!postTitle || postTitle.length > 300) return err<BlogInput>('Invalid title')

  if (!isTipTapDoc(blog.postContent)) return err<BlogInput>('Invalid content')
  if (hasInlineImage(blog.postContent)) return err<BlogInput>(INLINE_IMAGE_ERROR)

  const postExcerpt = optionalText(blog.postExcerpt, 2000)
  if (postExcerpt === undefined) return err<BlogInput>('Invalid excerpt')

  const postLink = typeof blog.postLink === 'string' ? blog.postLink.trim() : ''
  if (!postLink || postLink.length > 200) return err<BlogInput>('Invalid link')

  const postPicture = parsePicture(blog.postPicture)
  if (postPicture === undefined) return err<BlogInput>('Invalid picture')

  return ok<BlogInput>({
    id,
    postDate,
    postTitle,
    postContent: blog.postContent,
    postExcerpt,
    postLink,
    postPicture
  })
}

/** The course and review pages send { postContent }; the author is the logged-in user. */
export const parseContentInput = (body: unknown): Parsed<{ postContent: JSONContent }> => {
  if (!isObject(body) || !isTipTapDoc(body.postContent)) return err('Invalid content')
  if (hasInlineImage(body.postContent)) return err(INLINE_IMAGE_ERROR)
  return ok({ postContent: body.postContent })
}

export const parseIdInput = (body: unknown): Parsed<{ id: number }> => {
  const id = isObject(body) ? parseId(body.id) : null
  return id === null ? err('Invalid id') : ok({ id })
}

export interface ClassroomInput {
  className: string
  participants: number[]
}

export const parseClassroomInput = (body: unknown): Parsed<ClassroomInput> => {
  if (!isObject(body)) return err('Invalid body')
  const className = typeof body.className === 'string' ? body.className.trim() : ''
  if (!className || className.length > 200) return err('Invalid class name')
  if (!Array.isArray(body.participants) || body.participants.length === 0) {
    return err('Invalid participants')
  }
  if (body.participants.length > 500) return err('Too many participants')
  const ids = body.participants.map(parseId)
  if (ids.some((id) => id === null)) return err('Invalid participants')
  return ok({ className, participants: [...new Set(ids as number[])] })
}

export const VIDEO_FILE_TYPES = ['HLS', 'MP4'] as const
export type VideoFileType = (typeof VIDEO_FILE_TYPES)[number]

export interface VideoInput {
  name: string
  baseUrl: string
  fileType: VideoFileType
  allowAll: boolean
}

/**
 * The add/edit video form (FormData values). baseUrl is the video's folder, an http(s) URL with no
 * query or fragment; trailing slashes are dropped because the player appends `/index.m3u8` etc.
 */
export const parseVideoInput = (fields: {
  name: unknown
  baseUrl: unknown
  fileType: unknown
  allowAll: unknown
}): Parsed<VideoInput> => {
  const name = typeof fields.name === 'string' ? fields.name.trim() : ''
  if (!name || name.length > 200) return err('กรุณากรอกชื่อวิดีโอ (ไม่เกิน 200 ตัวอักษร)')
  const baseUrl =
    typeof fields.baseUrl === 'string' ? fields.baseUrl.trim().replace(/\/+$/, '') : ''
  const url = baseUrl.length <= 500 ? URL.parse(baseUrl) : null
  if (!url || !['https:', 'http:'].includes(url.protocol) || url.search || url.hash) {
    return err('ลิงก์วิดีโอไม่ถูกต้อง (ต้องเป็น https://... ไม่มี ? หรือ #)')
  }
  const fileType = typeof fields.fileType === 'string' ? fields.fileType.trim().toUpperCase() : ''
  if (!(VIDEO_FILE_TYPES as readonly string[]).includes(fileType)) {
    return err('ประเภทไฟล์ต้องเป็น HLS หรือ MP4')
  }
  return ok({
    name,
    baseUrl,
    fileType: fileType as VideoFileType,
    allowAll: fields.allowAll === 'on'
  })
}

/** Reads a JSON body; undefined when it is missing or not JSON. */
export const readJson = async (request: Request): Promise<unknown> => {
  try {
    return await request.json()
  } catch {
    return undefined
  }
}

export const badRequest = (message: string) =>
  Response.json({ success: false, message }, { status: 400 })

/** Prisma's error for a unique-constraint violation. */
export const isUniqueViolation = (e: unknown) => isObject(e) && e.code === 'P2002'

/** Prisma's error when the row to update or delete doesn't exist. */
export const isNotFound = (e: unknown) => isObject(e) && e.code === 'P2025'

/** Prisma's error for a foreign key pointing at a row that doesn't exist. */
export const isForeignKeyViolation = (e: unknown) => isObject(e) && e.code === 'P2003'
