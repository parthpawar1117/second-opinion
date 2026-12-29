/** Blanks out matches but keeps the length, so positions still point into the original text. */
export function blank(text: string, pattern: RegExp): string {
  return text.replace(pattern, (m) => m.replace(/[^\n]/g, ' '))
}

const SENTENCE_END = /[.!?][*_"'”’)\]]*(?:(?<=[A-Za-z][.!?])\d{1,3})?\s+(?=[A-Z"'“‘*[(])|\n+/g

/** Start and end of the sentence that contains the given span. */
export function sentenceRange(text: string, start: number, end: number): [number, number] {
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
  return [from, to]
}

/** The sentence that contains the given span, without Markdown marks. */
export function sentenceAt(text: string, start: number, end: number): string {
  return text
    .slice(...sentenceRange(text, start, end))
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*(?:#{1,6}\s+|[-*•]\s+)+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}
