import type { CheckResult } from '../core/check'

const site = (url: string) => new URL(url).hostname.replace(/^www\./, '')
export { site }

const LABELS = { proved: 'Proved', likely: 'Likely', unknown: 'Not known' } as const
/** The tag shown on a link, with the class that colours it. */
export const tagOf = (t: CheckResult) => (t.reason === 'other-number' ? { text: 'Different number', style: 'other' } : { text: LABELS[t.label], style: t.label })

const OPEN_PROBLEM: Record<string, string> = {
  blocked: 'This site does not let tools read the page.',
  'not-found': 'The site told us this page does not exist. Some sites say that only to tools, so open the link yourself.',
  timeout: 'This page took too long to open.',
  'too-large': 'This file is too large to check.',
  unsupported: 'This link is not a web page or PDF.',
  unsafe: 'This link is not a public web page.',
  empty: 'This page opened, but had no text we could read.',
  failed: 'This page did not open.',
}

export function explain(t: CheckResult): string {
  const who = t.origin?.name
  if (t.ratio) return `The page ties this number to ${who}. The study writes it as a ratio: ${t.ratio} means ${Math.round(Math.abs(Number(t.ratio) - 1) * 100)}% ${Number(t.ratio) > 1 ? 'higher' : 'lower'}.`
  if (t.label === 'proved')
    return t.steps.length > 1 ? `This page links to another page with the same number, which leads to ${who}.` : `The page ties this number to ${who}.`
  switch (t.reason) {
    case 'not-opened': return OPEN_PROBLEM[t.status] ?? OPEN_PROBLEM.failed!
    case 'number-missing': return 'We opened this page but did not find this number on it.'
    case 'not-in-summary': return 'We could only read this study’s summary, and this number is not in it. The full study may have it.'
    case 'other-number': return 'We read this page and did not find this number. The closest we found on it:'
    case 'several-credits': return `The page names more than one source for this number, including ${who}. We don’t count it.`
    case 'credit-nearby': return `${who} is named near the number, but not tied to it. We don’t count it.`
    case 'other-work': return `This is ${who}’s page, but it seems to be reporting a study by others. We don’t count it.`
    case 'speech': return `This is a talk on ${who}’s site, and it doesn’t say where the number comes from. We don’t count it.`
    case 'footnote': return `This is ${who}’s page, but a footnote on the number may name someone else. We don’t count it.`
    case 'background': return 'This paper mentions the number as earlier work, not as its own finding. We don’t count it.'
    default: return 'The number is here, but the page does not say who produced it.'
  }
}
