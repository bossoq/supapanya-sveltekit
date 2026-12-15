import { describe, expect, it, vi } from 'vitest'
import { CONTENT_ERROR_HTML, renderContent } from './renderContent.js'

const doc = (...content: unknown[]) => ({ type: 'doc', content })

describe('renderContent', () => {
  it('renders headings, paragraphs and marks with the site classes', () => {
    const html = renderContent(
      doc(
        {
          type: 'heading',
          attrs: { level: 1, textAlign: 'left' },
          content: [{ type: 'text', text: 'หัวข้อ' }]
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'ตัวหนา', marks: [{ type: 'bold' }] }]
        }
      )
    )
    expect(html).toContain('<h1')
    expect(html).toContain('text-2xl md:text-4xl')
    expect(html).toContain('<strong>ตัวหนา</strong>')
    expect(html).toContain('class="w-full text-lg md:text-xl py-2"')
  })

  it('keeps only ratio aspects as classes and escapes attributes', () => {
    const html = renderContent(
      doc(
        { type: 'image', attrs: { src: 'https://img.example/a.webp', alt: 'a"b', aspect: '2/3' } },
        { type: 'image', attrs: { src: 'https://img.example/b.webp', aspect: 'x" onerror="y' } }
      )
    )
    expect(html).toContain('aspect-[2/3]')
    expect(html).not.toContain('onerror="y')
    expect(html).toContain('alt="a&quot;b"')
  })

  it('lazy-loads images', () => {
    const html = renderContent(doc({ type: 'image', attrs: { src: 'https://img.example/a.webp' } }))
    expect(html).toContain('loading="lazy"')
    expect(html).toContain('decoding="async"')
  })

  it('drops javascript: links', () => {
    const html = renderContent(
      doc({
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'x',
            marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]
          }
        ]
      })
    )
    expect(html).not.toContain('javascript:')
  })

  it('shows a notice for content that does not fit the schema', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(renderContent(doc({ type: 'nope' }))).toBe(CONTENT_ERROR_HTML)
    expect(renderContent(null)).toBe(CONTENT_ERROR_HTML)
  })
})
