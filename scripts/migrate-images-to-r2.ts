/**
 * Data migration: base64 image data URIs in postTable → Cloudflare R2 URLs
 *
 * Moves every `data:image/...;base64,...` string found in postTable.postContent (TipTap JSON)
 * and postTable.postPicture into R2 and rewrites it to the public URL.
 *
 *   npx tsx scripts/migrate-images-to-r2.ts            # dry run: report only, no uploads
 *   npx tsx scripts/migrate-images-to-r2.ts --apply    # upload and update rows
 *
 * Needs DATABASE_URL and the R2_* variables (see .env.example). Back up the database first.
 * Safe to re-run — migrated rows have no data URIs left, and object keys are content hashes.
 */

import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient, type Prisma } from '@prisma/client'
import {
  createImageStore,
  externalizeDataUris,
  missingConfig,
  type UploadImage
} from '../src/lib/server/imageStore.ts'

const apply = process.argv.includes('--apply')

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL })
})

const config = {
  accountId: process.env.R2_ACCOUNT_ID ?? '',
  accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
  bucket: process.env.R2_BUCKET ?? '',
  publicUrl: process.env.R2_PUBLIC_URL ?? ''
}

async function main() {
  let upload: UploadImage
  let bytes = 0
  if (apply) {
    const missing = missingConfig(config)
    if (missing.length > 0) throw new Error(`Missing R2 config: ${missing.join(', ')}`)
    const store = createImageStore(config)
    upload = (data, contentType) => {
      bytes += data.length
      return store(data, contentType)
    }
  } else {
    console.log('Dry run — nothing will be uploaded or changed. Pass --apply to migrate.\n')
    upload = async (data) => {
      bytes += data.length
      return ''
    }
  }

  // One row at a time: rows holding base64 images can be several MB each.
  const ids = await prisma.postTable.findMany({ select: { id: true }, orderBy: { id: 'asc' } })
  let images = 0
  let rows = 0

  for (const { id } of ids) {
    const post = await prisma.postTable.findUnique({
      where: { id },
      select: { postTitle: true, postContent: true, postPicture: true }
    })
    if (!post) continue

    const content = await externalizeDataUris(post.postContent, upload)
    const picture = await externalizeDataUris(post.postPicture, upload)
    const count = content.count + picture.count
    if (count === 0) continue

    if (apply) {
      await prisma.postTable.update({
        where: { id },
        data: {
          postContent: content.value as Prisma.InputJsonValue,
          postPicture: picture.value
        }
      })
    }
    images += count
    rows++
    console.log(`  Post ${id} "${post.postTitle}": ${count} image(s)`)
  }

  console.log(`\n${apply ? 'Migrated' : 'Would migrate'}:`)
  console.log(`  Posts:  ${rows} of ${ids.length}`)
  console.log(`  Images: ${images} (${(bytes / 1024 / 1024).toFixed(1)} MB)`)
}

main()
  .catch((err) => {
    console.error('Migration failed:', err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
