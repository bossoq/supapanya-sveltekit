// Client-side helpers for the JSON API. They turn the failures every caller used to miss (an
// expired session, a non-JSON error page, no network) into a toast, so a save never fails
// silently. Callers still show their own message for ordinary failures (handled: false).
import { addToast } from './store.js'

export const SESSION_EXPIRED = 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่'
const BAD_REPLY = 'เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง'
const NO_NETWORK = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; message?: string; handled: boolean }

export const requestJson = async <T = Record<string, unknown>>(
  url: string,
  init: RequestInit
): Promise<ApiResult<T>> => {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    addToast(NO_NETWORK, 'error')
    return { ok: false, status: 0, handled: true }
  }
  if (response.status === 401) {
    addToast(SESSION_EXPIRED, 'error')
    return { ok: false, status: 401, handled: true }
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    // e.g. Vercel's "Request Entity Too Large" page or a crash page
    addToast(BAD_REPLY, 'error')
    return { ok: false, status: response.status, handled: true }
  }
  const data = (await response.json().catch(() => null)) as
    (T & { success?: boolean; message?: string }) | null
  if (!data) {
    addToast(BAD_REPLY, 'error')
    return { ok: false, status: response.status, handled: true }
  }
  if (!response.ok || data.success === false) {
    return { ok: false, status: response.status, message: data.message, handled: false }
  }
  return { ok: true, data }
}

export const postJson = <T = Record<string, unknown>>(
  url: string,
  body: unknown,
  method: 'POST' | 'DELETE' = 'POST'
) =>
  requestJson<T>(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
const MAX_EDGE = 2560

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image could not be decoded'))
    img.src = url
  })

/**
 * Shrinks big photos in the browser before upload (the server keeps at most 2048 px anyway and
 * Vercel refuses bodies over ~4.5 MB). Small files go up unchanged, and so does a file the browser
 * can't decode (e.g. HEIC outside Safari): the size check after this then reports it.
 */
const shrink = async (file: File): Promise<Blob> => {
  if (file.size <= MAX_UPLOAD_BYTES || file.type === 'image/gif') return file
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const context = canvas.getContext('2d')
    if (!context) return file
    context.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', 0.85)
    )
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Uploads an image and returns its public URL, or null after showing a toast. */
export const uploadImage = async (file: File, imageType: 'full' | 'preview') => {
  const blob = await shrink(file)
  if (blob.size > MAX_UPLOAD_BYTES) {
    addToast('รูปภาพใหญ่เกิน 4 MB', 'error')
    return null
  }
  const form = new FormData()
  form.append('image', blob, file.name)
  form.append('imageType', imageType)
  const result = await requestJson<{ image: string }>('/api/processImage', {
    method: 'POST',
    body: form
  })
  if (result.ok) return result.data.image
  if (!result.handled) addToast('อัพโหลดรูปภาพไม่สำเร็จ', 'error')
  return null
}
