// Signed video URLs for vod.supapanya.com. nginx checks them with secure_link:
//
//   https://vod.supapanya.com/_s/<expires>/<sig>/<folder>/<file>
//   sig = base64url(md5("<expires>:<folder>:<secret>")), no padding
//
// One signature covers a whole folder, so the relative variant playlists and segments inside an
// HLS index.m3u8 resolve under the same signed prefix. nginx compares against the decoded folder
// name, so that is what gets signed. Expiry is rounded up to a 6-hour bucket (6–12 hours ahead):
// every page load in a bucket gets the same URL, which keeps the CDN cache and the player's
// resume position useful.
import { createHash } from 'node:crypto'

export const VOD_ORIGIN = 'https://vod.supapanya.com'
const BUCKET_SECONDS = 6 * 60 * 60

/** Unix time the signature stops working: the end of the bucket after the current one. */
export const vodExpiry = (nowMs: number) =>
  (Math.floor(nowMs / 1000 / BUCKET_SECONDS) + 2) * BUCKET_SECONDS

export const vodSignature = (expires: number, folder: string, secret: string) =>
  createHash('md5').update(`${expires}:${folder}:${secret}`).digest('base64url')

/**
 * Signs a video base URL (`https://vod.supapanya.com/<folder>`). Anything else, and every URL
 * when no secret is configured, comes back unchanged.
 */
export const signVodBaseUrl = (baseUrl: string, secret: string, nowMs = Date.now()) => {
  if (!secret) return baseUrl
  let url: URL
  try {
    url = new URL(baseUrl.replace(/\/+$/, ''))
  } catch {
    return baseUrl
  }
  if (url.origin !== VOD_ORIGIN || url.search || url.hash) return baseUrl
  const segments = url.pathname.split('/').filter(Boolean)
  if (segments.length !== 1) return baseUrl
  let folder: string
  try {
    folder = decodeURIComponent(segments[0])
  } catch {
    return baseUrl
  }
  if (folder.includes('/') || folder === '_s') return baseUrl
  const expires = vodExpiry(nowMs)
  return `${VOD_ORIGIN}/_s/${expires}/${vodSignature(expires, folder, secret)}/${segments[0]}`
}
