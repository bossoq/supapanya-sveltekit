import { describe, expect, it } from 'vitest'
import { signVodBaseUrl, vodExpiry, vodSignature } from './vodSign.js'

// vectors computed independently, the way nginx's secure_link_md5 does it:
//   printf '%s' '1797300000:Factorial-ForHLS+Dash:test-secret' | openssl md5 -binary | base64url
describe('vodSignature', () => {
  it('matches openssl md5 in base64url without padding', () => {
    expect(vodSignature(1797300000, 'Factorial-ForHLS+Dash', 'test-secret')).toBe(
      'rTka4nr5RFW5372D9HPDrQ'
    )
    expect(vodSignature(1797300000, 'ห้องเรียน 1', 'test-secret')).toBe('nPlrMqA75nbHFWZBPg-tNg')
  })
})

describe('vodExpiry', () => {
  const H = 3600_000
  it('lands 6 to 12 hours ahead on a 6-hour boundary', () => {
    for (const now of [0, 1, 6 * H - 1, 6 * H, 1797268000_000]) {
      const left = vodExpiry(now) * 1000 - now
      expect(left).toBeGreaterThan(6 * H)
      expect(left).toBeLessThanOrEqual(12 * H)
      expect(vodExpiry(now) % (6 * 3600)).toBe(0)
    }
  })
  it('is stable within a bucket', () => {
    expect(vodExpiry(6 * H)).toBe(vodExpiry(12 * H - 1))
  })
})

describe('signVodBaseUrl', () => {
  const now = 1797268000_000
  const exp = vodExpiry(now)
  it('signs the decoded folder and keeps the encoded path', () => {
    expect(signVodBaseUrl('https://vod.supapanya.com/Factorial-ForHLS+Dash', 's', now)).toBe(
      `https://vod.supapanya.com/_s/${exp}/${vodSignature(exp, 'Factorial-ForHLS+Dash', 's')}/Factorial-ForHLS+Dash`
    )
    const encoded = 'https://vod.supapanya.com/%E0%B8%AB%E0%B9%89%E0%B8%AD%E0%B8%87%201'
    expect(signVodBaseUrl(encoded, 's', now)).toBe(
      `https://vod.supapanya.com/_s/${exp}/${vodSignature(exp, 'ห้อง 1', 's')}/%E0%B8%AB%E0%B9%89%E0%B8%AD%E0%B8%87%201`
    )
  })
  it('drops a trailing slash', () => {
    expect(signVodBaseUrl('https://vod.supapanya.com/M4-20-HLSNew/', 's', now)).toMatch(
      /\/_s\/\d+\/[\w-]+\/M4-20-HLSNew$/
    )
  })
  it('leaves other URLs, nested paths and the no-secret case alone', () => {
    for (const url of [
      'https://example.com/x',
      'https://vod.supapanya.com/a/b',
      'https://vod.supapanya.com/',
      'https://vod.supapanya.com/x?y=1',
      'https://vod.supapanya.com/a%2Fb',
      'not a url'
    ]) {
      expect(signVodBaseUrl(url, 's', now)).toBe(url)
    }
    expect(signVodBaseUrl('https://vod.supapanya.com/x', '', now)).toBe(
      'https://vod.supapanya.com/x'
    )
  })
})
