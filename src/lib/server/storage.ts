import {
  R2_ACCESS_KEY_ID,
  R2_ACCOUNT_ID,
  R2_BUCKET,
  R2_PUBLIC_URL,
  R2_SECRET_ACCESS_KEY
} from '$app/env/private'
import { createImageStore, missingConfig, type UploadImage } from './imageStore.js'

const config = {
  accountId: R2_ACCOUNT_ID,
  accessKeyId: R2_ACCESS_KEY_ID,
  secretAccessKey: R2_SECRET_ACCESS_KEY,
  bucket: R2_BUCKET,
  publicUrl: R2_PUBLIC_URL
}

export const imageStoreConfigured = missingConfig(config).length === 0

/** Uploads an image to Cloudflare R2 and returns its public URL. */
export const uploadImage: UploadImage = imageStoreConfigured
  ? createImageStore(config)
  : async () => {
      throw new Error('Image storage is not configured')
    }
