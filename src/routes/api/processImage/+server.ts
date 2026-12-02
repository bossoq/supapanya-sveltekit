import sharp from 'sharp'
import { imageStoreConfigured, uploadImage } from '#lib/server/storage.js'
import type { RequestHandler } from './$types'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

export const POST: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ success: false, message: 'Forbidden' }, { status: 403 })
  }

  if (!imageStoreConfigured) {
    return Response.json(
      { success: false, message: 'Image storage is not configured' },
      { status: 503 }
    )
  }

  const data = await request.formData()
  if (!data) {
    return Response.json({ success: false, message: 'No data provided' }, { status: 400 })
  }
  const image = data.get('image')?.valueOf() as File | null
  const imageType = data.get('imageType')?.valueOf() as string | null
  if (!image || !imageType) {
    return Response.json(
      { success: false, message: 'No image or image type provided' },
      { status: 400 }
    )
  }
  if (!ALLOWED_TYPES.includes(image.type)) {
    return Response.json({ success: false, message: 'Invalid image type' }, { status: 400 })
  }
  if (image.size > MAX_SIZE_BYTES) {
    return Response.json({ success: false, message: 'Image exceeds 10 MB limit' }, { status: 400 })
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
  const image = sharp(data)
  const metadata = await image.metadata()
  if (metadata.width && metadata.height) {
    const aspectRatio = metadata.width / metadata.height
    const newWidth = Math.min(metadata.width, imageType === 'full' ? 2048 : 640)
    const newHeight = Math.round(newWidth / aspectRatio)
    const resizedImage = await image.resize(newWidth, newHeight).webp().toBuffer()
    return uploadImage(resizedImage, 'image/webp')
  } else {
    throw new Error('Invalid image')
  }
}
