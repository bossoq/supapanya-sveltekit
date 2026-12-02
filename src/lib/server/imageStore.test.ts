import { describe, expect, it, vi } from 'vitest'
import {
  createImageStore,
  externalizeDataUris,
  imageKey,
  missingConfig,
  normalizePublicUrl
} from './imageStore.js'

const config = {
  accountId: 'acct',
  accessKeyId: 'key',
  secretAccessKey: 'secret',
  bucket: 'bucket',
  publicUrl: 'https://img.example.com/'
}

describe('imageKey', () => {
  it('is stable for the same bytes and differs for different bytes', () => {
    const a = imageKey(Buffer.from('a'), 'image/webp')
    expect(a).toBe(imageKey(Buffer.from('a'), 'image/webp'))
    expect(a).not.toBe(imageKey(Buffer.from('b'), 'image/webp'))
    expect(a).toMatch(/^images\/[0-9a-f]{32}\.webp$/)
  })
})

describe('missingConfig', () => {
  it('lists empty values', () => {
    expect(missingConfig(config)).toEqual([])
    expect(missingConfig({ ...config, bucket: '' })).toEqual(['bucket'])
  })
})

describe('normalizePublicUrl', () => {
  it('adds https:// when the scheme is missing and strips trailing slashes', () => {
    expect(normalizePublicUrl('img.example.com')).toBe('https://img.example.com')
    expect(normalizePublicUrl(' img.example.com/ ')).toBe('https://img.example.com')
    expect(normalizePublicUrl('https://img.example.com//')).toBe('https://img.example.com')
    expect(normalizePublicUrl('http://localhost:9000')).toBe('http://localhost:9000')
  })
})

describe('createImageStore', () => {
  it('signs a PUT to the bucket and returns the public URL', async () => {
    const fetcher = vi.fn(async (_request: Request) => new Response(null, { status: 200 }))
    const upload = createImageStore(config, fetcher as unknown as typeof fetch)
    const data = Buffer.from('hello')

    const url = await upload(data, 'image/webp')

    const key = imageKey(data, 'image/webp')
    expect(url).toBe(`https://img.example.com/${key}`)
    const request = fetcher.mock.calls[0]![0]
    expect(request.method).toBe('PUT')
    expect(request.url).toBe(`https://acct.r2.cloudflarestorage.com/bucket/${key}`)
    expect(request.headers.get('content-type')).toBe('image/webp')
    expect(request.headers.get('authorization')).toContain('AWS4-HMAC-SHA256')
    expect(Buffer.from(await request.arrayBuffer())).toEqual(data)
  })

  it('throws when the upload is rejected', async () => {
    const fetcher = async () => new Response('denied', { status: 403 })
    const upload = createImageStore(config, fetcher as unknown as typeof fetch)
    await expect(upload(Buffer.from('x'), 'image/webp')).rejects.toThrow('403')
  })
})

describe('externalizeDataUris', () => {
  it('replaces nested data URIs and leaves everything else alone', async () => {
    const upload = vi.fn(async (data: Buffer, type: string) => `url:${type}:${data.toString()}`)
    const dataUri = `data:image/webp;base64,${Buffer.from('pic').toString('base64')}`
    const doc = {
      type: 'doc',
      content: [
        { type: 'image', attrs: { src: dataUri, alt: null, aspect: 1.5 } },
        { type: 'image', attrs: { src: 'https://example.com/a.jpg' } },
        { type: 'text', text: 'data:image is just text' }
      ]
    }

    const { value, count } = await externalizeDataUris(doc, upload)

    expect(count).toBe(1)
    expect(value.content[0]!.attrs).toEqual({ src: 'url:image/webp:pic', alt: null, aspect: 1.5 })
    expect(value.content.slice(1)).toEqual(doc.content.slice(1))
    expect(doc.content[0]!.attrs!.src).toBe(dataUri)
  })

  it('handles a bare string and null', async () => {
    const upload = async () => 'url'
    expect(await externalizeDataUris('data:image/png;base64,AAAA', upload)).toEqual({
      value: 'url',
      count: 1
    })
    expect(await externalizeDataUris(null, upload)).toEqual({ value: null, count: 0 })
  })
})
