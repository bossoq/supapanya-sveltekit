import sharp from 'sharp'
import { imageStoreConfigured, uploadImage } from '#lib/server/storage.js'
import type { RequestHandler } from './$types'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
// Vercel rejects request bodies over ~4.5 MB before they reach us, so say so clearly at 4 MB
const MAX_SIZE_BYTES = 4 * 1024 * 1024

export const POST: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ success: false, message: 'ไม่มีสิทธิ์ทำรายการนี้' }, { status: 403 })
  }

  if (!imageStoreConfigured) {
    return Response.json(
      { success: false, message: 'Image storage is not configured' },
      { status: 503 }
    )
  }

  let data: FormData
  try {
    data = await request.formData()
  } catch {
    return Response.json({ success: false, message: 'No data provided' }, { status: 400 })
  }
  const image = data.get('image')
  const imageType = data.get('imageType')
  if (!(image instanceof File) || (imageType !== 'full' && imageType !== 'preview')) {
    return Response.json(
      { success: false, message: 'No image or image type provided' },
      { status: 400 }
    )
  }
  if (!ALLOWED_TYPES.includes(image.type)) {
    return Response.json({ success: false, message: 'Invalid image type' }, { status: 400 })
  }
  if (image.size > MAX_SIZE_BYTES) {
    return Response.json({ success: false, message: 'Image exceeds 4 MB limit' }, { status: 400 })
  }
  const imageBuffer = Buffer.from(await image.arrayBuffer())
  try {
    const imageUrl = await resizeImage(imageBuffer, imageType)
    return Response.json({ success: true, image: imageUrl })
  } catch (error) {
    console.error('processImage failed:', error)
    return Response.json({ success: false, message: 'Error processing image' }, { status: 500 })
  }
}

/** Resizes to WebP, stores it, and returns the public URL. */
const resizeImage = async (data: Buffer, imageType = 'full'): Promise<string> => {
  if (!data) {
    throw new Error('Invalid image')
  }
  // rotate() applies the EXIF orientation first, so phone photos don't come out sideways, and the
  // width limit then applies to the upright picture (height follows the aspect ratio)
  const image = sharp(data).rotate()
  const metadata = await image.metadata()
  if (!metadata.width || !metadata.height) {
    throw new Error('Invalid image')
  }
  const resizedImage = await image
    .resize({ width: imageType === 'full' ? 2048 : 640, withoutEnlargement: true })
    .webp()
    .toBuffer()
  return uploadImage(resizedImage, 'image/webp')
}
