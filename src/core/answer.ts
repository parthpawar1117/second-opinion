import { findNumbers, type FoundNumber } from './numbers'
import { blank, sentenceAt } from './text'

export interface AnswerNumber extends FoundNumber {
  sentence: string
}
export interface AnswerLink {
  url: string
  label: string
}
export interface Answer {
  /** Our best guess at the key number. The person can change it. */
  main: AnswerNumber | null
  numbers: AnswerNumber[]
  links: AnswerLink[]
}

const TRACKING = /^(?:utm_\w+|gclid|fbclid|srsltid|trk)$/i

/** A web address without tracking or page anchors, or null if it is not one. */
export function cleanUrl(input: string): string | null {
  let url: URL
  try {
    url = new URL(input.trim().replace(/\\([^\w\s])/g, '$1').replace(/(?:%20)+$/, ''))
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key)
  url.hash = ''
  return url.href
}

interface RawLink {
  start: number
  end: number
  label: string
  target: string
}

/** Finds [label](address) and bare addresses, allowing balanced brackets inside the address. */
function findLinks(text: string): RawLink[] {
  const links: RawLink[] = []
  for (const m of text.matchAll(/https?:\/\//gi)) {
    const start = m.index
    if (links.some((l) => start < l.end)) continue
    let depth = 0
    let end = start
    while (end < text.length) {
      const c = text[end]!
      if (/[\s<>"]/.test(c)) break
      if (c === '(') depth++
      if (c === ')' && depth-- === 0) break
      end++
    }
    const label = /\[([^\]\n]*)\]\($/.exec(text.slice(0, start))?.[1]
    const target = text.slice(start, end)
    links.push({ start, end, label: label ?? '', target: label === undefined ? target.replace(/[.,;:!?*\]]+$/, '') : target })
  }
  return links
}

export function readAnswer(text: string): Answer {
  const raw = findLinks(text)
  const links: AnswerLink[] = []
  for (const { target, label } of raw) {
    const url = cleanUrl(target)
    if (url && !links.some((l) => l.url === url)) links.push({ url, label: label || new URL(url).hostname })
  }

  let visible = text
  for (const { start, end } of raw) visible = visible.slice(0, start) + ' '.repeat(end - start) + visible.slice(end)
  // A repeated question is not part of the answer.
  visible = blank(visible, /^.*\?[*_\s]*$/gm)

  const numbers = findNumbers(visible).map((n) => ({ ...n, sentence: sentenceAt(text, n.start, n.end) }))
  return { main: numbers[0] ?? null, numbers, links }
}
