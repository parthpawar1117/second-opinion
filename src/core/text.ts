/** Blanks out matches but keeps the length, so positions still point into the original text. */
export function blank(text: string, pattern: RegExp): string {
  return text.replace(pattern, (m) => m.replace(/[^\n]/g, ' '))
}

const SENTENCE_END = /[.!?][*_"'”’)\]]*\s+(?=[A-Z"'“‘*[(])|\n+/g

/** The sentence that contains the given span, without Markdown marks. */
export function sentenceAt(text: string, start: number, end: number): string {
  let from = 0
  let to = text.length
  for (const m of text.matchAll(SENTENCE_END)) {
    const boundary = m.index + m[0].length
    if (boundary <= start) from = boundary
    else if (m.index >= end) {
      to = boundary
      break
    }
  }
  return text
    .slice(from, to)
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*(?:#{1,6}\s+|[-*•]\s+)+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}
