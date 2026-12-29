import { PUBLISHERS } from './publishers'

export interface Origin {
  id: string
  name: string
}
interface Mention extends Origin {
  start: number
  end: number
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const ALIASES = PUBLISHERS.flatMap((p) => p.aliases.map((alias) => ({ alias, id: p.id, name: p.name })))
  .sort((a, b) => b.alias.length - a.alias.length)
  // One-word names must match exactly, so "who" is never read as WHO.
  .map(({ alias, id, name }) => ({ id, name, pattern: new RegExp(`(?<![\\w-])${escape(alias)}(?![\\w])`, /\s/.test(alias) ? 'gi' : 'g') }))

const ORG_WORD =
  /\b(?:Ministry|Department|Institute|Institution|University|Council|Centre|Center|Bureau|Authority|Board|Commission|Association|Foundation|Agency|Organi[sz]ation|Survey|Report|Index|Bank|Research|Group|Consult\w*|Labs?|Laboratory|Fund|Federation|Society|Office|Academy|College|Corporation|Programme|Network|Observatory)\b/
const PHRASE = /\b[A-Z][\w&’'-]*(?:\s+(?:(?:of|for|and|on|the|in|&)\s+)*[A-Z][\w&’-]*)+/g
/** A role, not the name of an organisation. */
const ROLE = /^(?:Working|Expert|Study|Research|Task|Steering|Advisory)\s+(?:Group|Team|Committee|Force|Panel|Board)\b/
const LEADING = /^(?:(?:The|A|An|In|By|As|On|At|For|From|This|That|And|But|According|Based|Union|Per|Source|Sources|Data)\s+)+/

const BY = String.raw`(?:by|from|of)`
const FIGURES = 'reports?|study|studies|survey|data|analysis|estimates?|figures|research|paper|statistics|numbers|projections?|findings'
const FILLER = String.raw`(?:(?:\d+(?:st|nd|rd|th)\s+(?:round|cycle|edition|phase)\s+of|the|a|an|its|India['’]s|new|latest|recent|annual|Union|government['’]s)\s+|["'“‘])*`
const CREDIT_BEFORE = new RegExp(
  String.raw`(?:according to|as per|[,(]\s*per|comes? from|taken from|based on|citing|sources?\s*:|(?:${FIGURES}|information|released|published|compiled|conducted|collected|prepared|provided|estimated)\s+${BY})\s*${FILLER}$`,
  'i',
)
const ONLY_REPEATS = new RegExp(String.raw`(?:cited|quoted|shared|told|tabled|accessed|repeated|reported)\s+(?:by|to)\s+${FILLER}$`, 'i')
const CREDIT_AFTER = new RegExp(
  String.raw`^["'”’]?(?:['’]s)?(?:\s*\([^)]{1,20}\))?(?:\s+[\w'’-]+){0,4}?\s+(?:${FIGURES}|said|says|estimated|expects|expected|predicts|predicted|projects|projected|attributes|attributed|measured|found|finds|show(?:s|ed)|puts?|reveal(?:s|ed)|categori[sz]ed|counted|counts|recorded|reported|calculated)(?![\w-])`,
  'i',
)

/** "(BLS, March 2026)" at the end of a sentence with a number. A bracket that only spells out a name does not count. */
function inBrackets(sentence: string, m: Mention, all: Mention[]): boolean {
  if (m.id.startsWith('name:') || !/\d.*\($/s.test(sentence.slice(0, m.start))) return false
  const rest = /^(?:\s+[A-Z][\w&-]*|\s+\d{4})*(?:,[^()]*)?\)\W*$/.exec(sentence.slice(m.end))
  return !!rest && !all.some((o) => o !== m && (o.start > m.end || (o.id === m.id && o.end >= m.start - 2)))
}

function mentions(sentence: string): Mention[] {
  const found: Mention[] = []
  const free = (start: number, end: number) => !found.some((f) => start < f.end && end > f.start)

  for (const { id, name, pattern } of ALIASES)
    for (const m of sentence.matchAll(pattern)) {
      const end = m.index + m[0].length
      if (free(m.index, end)) found.push({ id, name, start: m.index, end })
    }
  for (const m of sentence.matchAll(PHRASE)) {
    const lead = LEADING.exec(m[0])?.[0].length ?? 0
    const name = m[0].slice(lead).replace(/['’]s?$/, '')
    const start = m.index + lead
    // "Cost of a Data Breach Report" starts with small words, so only its end was caught.
    if (/\b(?:of|on|in|for)\s+(?:an?|the)\s+$/.test(sentence.slice(0, m.index)) && /\b(?:Report|Survey|Index|Study)$/.test(name)) continue
    if (/\s/.test(name) && ORG_WORD.test(name) && !ROLE.test(name) && free(start, start + name.length))
      found.push({ id: `name:${name.toLowerCase().replace(/\s+/g, ' ')}`, name, start, end: start + name.length })
  }
  return found.sort((a, b) => a.start - b.start)
}

/** Every organisation this sentence names, credited or not. */
export const namesIn = (sentence: string): string[] => [...new Set(mentions(sentence).map((m) => m.id))]

const CITATION = /\(([A-Z][\p{L}’'-]+(?:\s+(?:et al\.?|(?:&|and)\s+[A-Z][\p{L}’'-]+))?),?\s+((?:19|20)\d{2})[a-z]?\)/gu

/** The one source cited in brackets, such as "(Varatharajan, 2020)". Two citations leave doubt, so they give nothing. */
export function citationIn(sentence: string): Origin | null {
  const all = [...sentence.matchAll(CITATION)]
  if (all.length !== 1) return null
  const [, author = '', year = ''] = all[0]!
  if (/^(?:January|February|March|April|May|June|July|August|September|October|November|December|Spring|Summer|Autumn|Fall|Winter)$/.test(author)) return null
  const known = PUBLISHERS.find((p) => p.aliases.includes(author))
  return known ? { id: known.id, name: known.name } : { id: `cite:${author.toLowerCase()} ${year}`, name: `${author}, ${year}` }
}

/** Publishers this sentence credits. A name that is only mentioned, or only repeats a number, is left out. */
export function creditsIn(sentence: string): Origin[] {
  const credited: Origin[] = []
  const all = mentions(sentence)
  for (const mention of all) {
    const { id, name, start, end } = mention
    const before = sentence.slice(0, start)
    if (ONLY_REPEATS.test(before)) continue
    if (!CREDIT_BEFORE.test(before) && !CREDIT_AFTER.test(sentence.slice(end)) && !inBrackets(sentence, mention, all)) continue
    if (!credited.some((c) => c.id === id)) credited.push({ id, name })
  }
  return credited
}
