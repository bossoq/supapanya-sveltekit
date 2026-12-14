import { describe, expect, it, vi } from 'vitest'
import { cachedLoader } from './ttlCache.js'

describe('cachedLoader', () => {
  it('shares one load between callers inside the TTL, then loads again', async () => {
    let t = 0
    const load = vi.fn(async () => t)
    const cache = cachedLoader(load, 15_000, () => t)
    expect(await cache.get()).toBe(0)
    t = 14_999
    expect(await cache.get()).toBe(0)
    expect(load).toHaveBeenCalledTimes(1)
    t = 15_000
    expect(await cache.get()).toBe(15_000)
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('shares a load that is still in flight', async () => {
    let resolve!: (v: string) => void
    const load = vi.fn(() => new Promise<string>((r) => (resolve = r)))
    const cache = cachedLoader(load, 15_000, () => 0)
    const a = cache.get()
    const b = cache.get()
    resolve('x')
    expect(await Promise.all([a, b])).toEqual(['x', 'x'])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('does not keep a failure', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('quota'))
      .mockResolvedValueOnce('ok')
    const cache = cachedLoader(load, 15_000, () => 0)
    await expect(cache.get()).rejects.toThrow('quota')
    expect(await cache.get()).toBe('ok')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('loads again after clear()', async () => {
    const load = vi.fn(async () => 'v')
    const cache = cachedLoader(load, 15_000, () => 0)
    await cache.get()
    cache.clear()
    await cache.get()
    expect(load).toHaveBeenCalledTimes(2)
  })
})
