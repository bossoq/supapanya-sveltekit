// Signs video base URLs for the pages that play them. Without VOD_SIGNING_SECRET the URLs go out
// unsigned and nginx on vod.supapanya.com answers 403 to every one, so a missing secret in
// production is logged as an error (once per server instance).
import { dev } from '$app/env'
import { VOD_SIGNING_SECRET } from '$app/env/private'
import { signVodBaseUrl, VOD_ORIGIN } from './vodSign.js'

let warned = false

export const signVod = (baseUrl: string) => {
  if (!VOD_SIGNING_SECRET && !dev && !warned) {
    warned = true
    console.error('VOD_SIGNING_SECRET is not set: video URLs are unsigned and will get 403')
  }
  return signVodBaseUrl(baseUrl, VOD_SIGNING_SECRET)
}

/** Signed base URL of a folder on the video host, e.g. vodFolder('M4-20-HLSNew'). */
export const vodFolder = (folder: string) => signVod(`${VOD_ORIGIN}/${folder}`)
