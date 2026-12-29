import { Parser } from 'htmlparser2'
import { extractText } from 'unpdf'

export interface BlockLink {
  text: string
  url: string
  /** Position of the link text inside the block. */
  start: number
}
export interface Block {
  text: string
  links: BlockLink[]
  /** Page number, for PDFs. */
  page?: number
}
export interface Page {
  title: string
  siteName: string
  blocks: Block[]
}

const HIDDEN = new Set(['script', 'style', 'noscript', 'template', 'svg', 'nav', 'footer', 'iframe', 'select', 'button', 'textarea', 'title'])
const BREAKS = new Set([
  'p', 'div', 'li', 'ul', 'ol', 'dl', 'dt', 'dd', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'thead', 'tbody', 'section',
  'article', 'main', 'header', 'aside', 'blockquote', 'figure', 'figcaption', 'pre', 'form', 'hr', 'caption',
])
/** A row longer than this is page layout, not data. */
const MAX_ROW = 400

const squash = (s: string) => s.replace(/\s+/g, ' ').trim()

export function extractHtml(html: string, baseUrl: string): Page {
  const blocks: Block[] = []
  let title = ''
  let siteName = ''
  let inTitle = false
  let hidden = 0

  let text = ''
  let links: BlockLink[] = []
  let open: { url: string; start: number } | null = null
  /** Pieces of the table row being read, with a mark where a new cell began. */
  let row: { block: Block; newCell: boolean }[] | null = null
  let newCell = false

  const append = (raw: string) => {
    let piece = raw.replace(/\s+/g, ' ')
    if (text === '' || text.endsWith(' ')) piece = piece.replace(/^ /, '')
    text += piece
  }
  const closeLink = () => {
    if (!open) return
    const label = text.slice(open.start).trimEnd()
    if (label) links.push({ text: label, url: open.url, start: open.start })
    open = null
  }
  const flush = () => {
    const reopened = open?.url
    closeLink()
    const block = { text: text.trimEnd(), links }
    text = ''
    links = []
    if (reopened) open = { url: reopened, start: 0 }
    if (!block.text) return
    if (row) {
      row.push({ block, newCell })
      newCell = false
    } else blocks.push(block)
  }
  const closeRow = () => {
    flush()
    if (!row) return
    const parts = row
    row = null
    if (parts.reduce((n, p) => n + p.block.text.length, 0) > MAX_ROW) {
      blocks.push(...parts.map((p) => p.block))
      return
    }
    const joined: Block = { text: '', links: [] }
    for (const { block, newCell } of parts) {
      if (joined.text) joined.text += newCell ? ' | ' : ' '
      const shift = joined.text.length
      joined.text += block.text
      joined.links.push(...block.links.map((l) => ({ ...l, start: l.start + shift })))
    }
    if (joined.text) blocks.push(joined)
  }

  const parser = new Parser({
    onopentag(name, attributes) {
      if (name === 'title' && !title) inTitle = true
      if (name === 'meta' && attributes.property === 'og:site_name') siteName = squash(attributes.content ?? '')
      if (HIDDEN.has(name)) hidden++
      if (hidden) return
      if (name === 'tr') {
        closeRow()
        row = []
      } else if (name === 'td' || name === 'th') {
        flush()
        newCell = true
      } else if (name === 'br') append(' ')
      else if (BREAKS.has(name)) flush()
      else if (name === 'a') {
        closeLink()
        const url = webAddress(attributes.href, baseUrl)
        if (url) open = { url, start: text.length }
      }
    },
    ontext(data) {
      if (inTitle) title += data
      if (!hidden) append(data)
    },
    onclosetag(name) {
      if (name === 'title') inTitle = false
      if (HIDDEN.has(name)) {
        hidden = Math.max(0, hidden - 1)
        return
      }
      if (hidden) return
      if (name === 'a') closeLink()
      else if (name === 'tr' || name === 'table') closeRow()
      else if (BREAKS.has(name) || name === 'td' || name === 'th') flush()
    },
  })
  parser.write(html)
  parser.end()
  closeRow()
  return { title: squash(title), siteName, blocks }
}

function webAddress(href: string | undefined, base: string): string | null {
  if (!href) return null
  try {
    const url = new URL(href, base)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

/** Long reports are read up to this page, to keep each check quick. */
export const MAX_PDF_PAGES = 60

export async function extractPdf(data: Uint8Array): Promise<Page> {
  const { text } = await extractText(data, { pages: Array.from({ length: MAX_PDF_PAGES }, (_, i) => i + 1) })
  const blocks = text.flatMap((pageText, i) =>
    pageText
      .split(/\n\s*\n/)
      .map(squash)
      .filter(Boolean)
      .map((t) => ({ text: t, links: [], page: i + 1 })),
  )
  return { title: '', siteName: '', blocks }
}
