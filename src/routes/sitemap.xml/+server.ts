import { prisma } from '#lib/server/db.js'
import type { RequestHandler } from './$types'

const site = 'https://supapanya.com'
// public pages; members-only and admin pages are left out (and disallowed in robots.txt)
const staticPages = ['', '/blog', '/course', '/review', '/portfolio', '/studytips', '/contact']

const escapeXml = (s: string) =>
  s.replace(
    /[<>&'"]/g,
    (c) => `&${{ '<': 'lt', '>': 'gt', '&': 'amp', "'": 'apos', '"': 'quot' }[c]};`
  )

export const GET: RequestHandler = async () => {
  const posts = await prisma.postTable.findMany({
    where: { postType: 'blog', postStatus: 'publish' },
    select: { postLink: true, postDate: true },
    orderBy: { postDate: 'desc' }
  })
  const urls = [
    ...staticPages.map((path) => `  <url><loc>${site}${path}</loc></url>`),
    ...posts.map(
      (p) =>
        `  <url><loc>${site}/blog/${escapeXml(encodeURIComponent(p.postLink))}</loc>` +
        `<lastmod>${p.postDate.toISOString().slice(0, 10)}</lastmod></url>`
    )
  ]
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'max-age=0, s-maxage=3600'
    }
  })
}
