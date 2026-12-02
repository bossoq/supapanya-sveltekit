import { createHash } from 'node:crypto'
import { AwsClient } from 'aws4fetch'

// No SvelteKit imports here: scripts/migrate-images-to-r2.ts uses this module outside the app.

export type ImageStoreConfig = {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
  /** Public base URL of the bucket, e.g. https://img.example.com */
  publicUrl: string
}

export type UploadImage = (data: Buffer, contentType: string) => Promise<string>

const EXTENSIONS: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg'
}

/** Keys are content hashes, so uploading the same bytes twice yields the same URL. */
export const imageKey = (data: Buffer, contentType: string): string => {
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 32)
  return `images/${hash}.${EXTENSIONS[contentType] ?? 'bin'}`
}

export const missingConfig = (config: ImageStoreConfig): string[] =>
  Object.entries(config)
    .filter(([, value]) => !value)
    .map(([name]) => name)

/** Without a scheme the browser treats the stored URL as relative to the current page. */
export const normalizePublicUrl = (publicUrl: string): string => {
  const trimmed = publicUrl.trim().replace(/\/+$/, '')
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

export const createImageStore = (
  config: ImageStoreConfig,
  fetcher: typeof fetch = fetch
): UploadImage => {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: 's3',
    region: 'auto'
  })
  const endpoint = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`
  const publicUrl = normalizePublicUrl(config.publicUrl)

  return async (data, contentType) => {
    const key = imageKey(data, contentType)
    const request = await client.sign(`${endpoint}/${key}`, {
      method: 'PUT',
      body: new Uint8Array(data),
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable'
      }
    })
    const response = await fetcher(request)
    if (!response.ok) {
      throw new Error(`R2 upload failed (${response.status}): ${await response.text()}`)
    }
    return `${publicUrl}/${key}`
  }
}

const DATA_URI = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/is

/**
 * Returns a copy of `value` with every base64 image data URI (at any depth) uploaded and
 * replaced by its URL. `count` is the number of data URIs replaced.
 */
export const externalizeDataUris = async <T>(
  value: T,
  upload: UploadImage
): Promise<{ value: T; count: number }> => {
  let count = 0
  const walk = async (node: unknown): Promise<unknown> => {
    if (typeof node === 'string') {
      const match = DATA_URI.exec(node)
      if (!match) return node
      count++
      return upload(Buffer.from(match[2], 'base64'), match[1].toLowerCase())
    }
    if (Array.isArray(node)) {
      const out = []
      for (const item of node) out.push(await walk(item))
      return out
    }
    if (node && typeof node === 'object') {
      const out: Record<string, unknown> = {}
      for (const [key, item] of Object.entries(node)) out[key] = await walk(item)
      return out
    }
    return node
  }
  return { value: (await walk(value)) as T, count }
}
