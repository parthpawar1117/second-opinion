import type { Origin } from './credit'
import type { Page } from './extract'
import { PUBLISHERS } from './publishers'

/** Endings such as "co.uk" and "gov.in", where the site's name comes one part earlier. */
const SECOND_LEVEL = new Set(['co', 'com', 'org', 'gov', 'nic', 'ac', 'net', 'edu', 'or', 'go'])
/** These sites gather figures from others, so their own name on a report proves nothing. */
const GATHERERS = new Set(['datareportal', 'statista', 'wikipedia', 'pib', 'youtube', 'medium', 'linkedin', 'substack', 'researchgate', 'scribd', 'slideshare'])
/** Words allowed between a site's name and its report: titles, years and small words, but no verbs. */
const TITLE_WORDS = String.raw`(?:\s+(?:\([^)]{1,30}\)|\p{Lu}[\p{L}\p{N}’'&-]*|\d{4}|of|a|an|the|and|for|on|in|newly|released|latest|new|annual|global)){0,8}?`

/** The site's name as the page itself writes it, found from its address. */
function namePattern(url: string): string | null {
  const parts = new URL(url).hostname.split('.').slice(0, -1)
  if (parts.length > 1 && SECOND_LEVEL.has(parts.at(-1)!)) parts.pop()
  const label = (parts.at(-1) ?? '').replace(/[^a-z\d]/g, '')
  if (label.length < 3 || label === 'www' || GATHERERS.has(label)) return null
  // "sleepindata" is written "Sleep in Data".
  return String.raw`(?<![\p{L}\p{N}])(?=\p{Lu})` + [...label].map((c) => (/[a-z]/.test(c) ? `[${c}${c.toUpperCase()}]` : c)).join(String.raw`[\s-]?`) + String.raw`(?![\p{L}\p{N}])`
}

const asOrigin = (written: string): Origin => {
  const name = written.replace(/\s+/g, ' ')
  const known = PUBLISHERS.find((p) => p.aliases.some((a) => a.toLowerCase() === name.toLowerCase()))
  return known ? { id: known.id, name: known.name } : { id: `site:${name.toLowerCase().replace(/[\s-]/g, '')}`, name }
}

/** "The 2024 Imperva Bad Bot Report" on imperva.com: the site names a report as its own. */
export function ownReport(url: string, text: string): Origin | null {
  const name = namePattern(url)
  if (!name) return null
  const report = String.raw`(?:['’]s|®|™)?${TITLE_WORDS}\s+(?:Reports?|Survey|Index|Study|Barometer|Census|Red List)(?![\p{L}])`
  const recorded = String.raw`\s+(?:has|have)\s+(?:ever\s+)?(?:reported|recorded|measured|observed)\b`
  const m = new RegExp(`(${name})(?:${report}|${recorded})`, 'u').exec(text)
  return m ? asOrigin(m[1]!) : null
}

const OWN_SUM = /\b(?:I|[Ww]e)(?:['’]ve|\s+have)?\s+(?:calculated|estimated|computed|worked out)\b|\b[Oo]ur\s+(?:own\s+)?(?:calculations?|estimates?)\b/
const QUOTED = /["“”]|\b(?:said|says|told)\b/

/** "I've calculated the share": the writer made the number. Someone else's quoted words do not count. */
export function ownSum(url: string, page: Page, text: string): Origin | null {
  if (!OWN_SUM.test(text) || QUOTED.test(text)) return null
  const name = namePattern(url)
  const written = name && new RegExp(name, 'u').exec([page.siteName, page.title, ...page.blocks.map((b) => b.text)].join('\n'))
  return written ? asOrigin(written[0]) : null
}

/** A talk repeats figures without saying where they come from. */
export const isSpeech = (page: Page): boolean =>
  page.blocks.slice(0, 40).some((b) => /\b(?:my|our) (?:great )?(?:pleasure|privilege|honou?r) to\b|\bladies and gentlemen\b|\b(?:dear|distinguished) (?:colleagues|guests|delegates)\b|\bexcellencies\b/i.test(b.text))
