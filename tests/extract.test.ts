import { describe, expect, it } from 'vitest'
import { extractHtml } from '../src/core/extract'

const page = (body: string, head = '') => extractHtml(`<html><head>${head}</head><body>${body}</body></html>`, 'https://site.org/a/')

describe('extractHtml', () => {
  it('reads title, site name and paragraphs', () => {
    const p = page('<h1>Jobs</h1><p>92 million &amp; more</p>', '<title>Jobs 2030</title><meta property="og:site_name" content="Site">')
    expect(p.title).toBe('Jobs 2030')
    expect(p.siteName).toBe('Site')
    expect(p.blocks.map((b) => b.text)).toEqual(['Jobs', '92 million & more'])
  })
  it('drops menus, footers, scripts and styles', () => {
    const p = page('<nav>Menu 5</nav><script>var x=92</script><style>p{}</style><p>Real</p><footer>2026</footer>')
    expect(p.blocks.map((b) => b.text)).toEqual(['Real'])
  })
  it('keeps where each link sits in its sentence', () => {
    const [b] = page('<p>About 3.2% were <a href="/pib?id=1">recorded as closed</a> by January.</p>').blocks
    const link = b!.links[0]!
    expect(link.url).toBe('https://site.org/pib?id=1')
    expect(b!.text.slice(link.start, link.start + link.text.length)).toBe('recorded as closed')
  })
  it('keeps a table row together, even with paragraphs in its cells', () => {
    const p = page('<table><tr><td><p>2022-23</p></td><td><p>41,36,188</p></td></tr><tr><td>2023-24</td><td>26,81,840</td></tr></table>')
    expect(p.blocks.map((b) => b.text)).toEqual(['2022-23 | 41,36,188', '2023-24 | 26,81,840'])
  })
  it('keeps paragraphs apart when a table is only used for layout', () => {
    const long = 'word '.repeat(60).trim()
    const p = page(`<table><tr><td><p>${long}</p><p>${long}</p></td></tr></table>`)
    expect(p.blocks).toHaveLength(2)
  })
  it('does not join words across tags or line breaks', () => {
    expect(page('<p>one<br>two</p><div>three<div>four</div></div>').blocks.map((b) => b.text)).toEqual(['one two', 'three', 'four'])
  })
  it('ignores links that are not web pages', () => {
    expect(page('<p><a href="javascript:x()">a</a> <a href="mailto:a@b.c">b</a></p>').blocks[0]!.links).toEqual([])
  })
  it('survives broken HTML', () => {
    expect(page('<p>open <b>bold<p>next').blocks.map((b) => b.text)).toEqual(['open bold', 'next'])
  })
})
