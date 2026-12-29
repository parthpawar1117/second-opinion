import { citationIn, creditsIn, namesIn, type Origin } from './credit'
import type { Page } from './extract'
import { findNumbers, sameNumber, type FoundNumber } from './numbers'
import type { OpenResult, OpenStatus } from './open-page'
import { paperId } from './papers'
import { PUBLISHERS, publisherOfSite } from './publishers'
import { sameSubject, subjectWords } from './subject'
import { sentenceAt, sentenceRange } from './text'

export type Label = 'proved' | 'likely' | 'unknown'
export type Reason = 'not-opened' | 'number-missing' | 'no-credit' | 'several-credits' | 'credit-nearby' | 'background' | 'footnote' | 'other-work'
export type Opener = (url: string) => Promise<OpenResult>
export type Claim = Pick<FoundNumber, 'value' | 'step' | 'kind'> & {
  /** The AI's own words, used to check that a page means the same thing. */
  about?: string
}

export interface Step {
  url: string
  /** The sentence on that page which holds the number. */
  quote: string
}
export interface Trace {
  url: string
  label: Label
  status: OpenStatus
  /** Why the source is not proved. */
  reason: Reason | null
  origin: Origin | null
  steps: Step[]
}

interface Match {
  block: number
  quote: string
  links: string[]
  /** A footnote mark follows the number. */
  footnote: boolean
}

const MAX_HOPS = 2
const NEARBY_BEFORE = 8
const NEARBY_AFTER = 3
/** PDF text can run on for pages. A credit further away than this is not about the number. */
const REACH = 300
const MAX_PAPERS = 4
const FOOTNOTE = /^[[(]?\d{1,3}[\])]?$/
/** "control2." is a word with a footnote number that lost its formatting. */
const WORD_WITH_NOTE = /\p{Ll}{4,}\d{1,2}(?=[\s.,;)]|$)/u
/** Words that show the site is reporting work done by others. */
const OTHER_WORK = /\b(?:stud(?:y|ies)|authors?|researchers?|scientists?|experts|working group|et al|meta-analys[ie]s|journal)\b/i
const BACKGROUND = /^(?:background|context|introduction|importance|objectives?|aims?|purpose)\b/i
const THE_REPORT_SAID =
  /\b(?:the|this|that)\s+(?:same\s+|latest\s+)?(?:report|study|survey|ministry|agency|bureau|board|department|council|analysis|paper|authors?)(?:\s+(?:has|have|also))*\s+(?:said|says|stated|states|noted|notes|found|finds|show(?:s|ed)|estimate[sd]?|revealed|reveals|added|puts?)\b/i

/** Tables often leave the unit in the heading, so a long exact number may match without one. */
function matches(claim: Claim, n: FoundNumber): boolean {
  if (sameNumber(claim, n)) return true
  const exact = n.kind === 'count' && n.step <= 1 && n.value >= 10_000
  return exact && ['mass', 'volume'].includes(claim.kind) && sameNumber({ ...claim, kind: 'count' }, n)
}

function findClaim(claim: Claim, page: Page): Match[] {
  // Four or more exact digits do not turn up by chance, so only rounder numbers need the subject check.
  const digits = Math.round(claim.value / claim.step).toString().replace(/0+$/, '').length
  const about = digits >= 4 ? new Set<string>() : subjectWords(claim.about ?? '')
  const topic = [page.title, ...page.blocks.slice(0, 5).map((b) => b.text.slice(0, REACH))]
  return page.blocks.flatMap((block, index) =>
    findNumbers(block.text)
      .filter((n) => matches(claim, n))
      .map((n) => {
        const range = sentenceRange(block.text, n.start, n.end)
        const from = Math.max(range[0], n.start - REACH)
        const to = Math.min(range[1], n.end + REACH)
        return {
          block: index,
          quote: sentenceAt(block.text.slice(from, to), n.start - from, n.end - from),
          links: block.links.filter((l) => l.start >= from && l.start < to).map((l) => l.url),
          footnote: block.links.some((l) => l.start > n.start && l.start <= to && FOOTNOTE.test(l.text.trim())) || WORD_WITH_NOTE.test(block.text.slice(n.end, to)),
        }
      })
      .filter((m) => {
        const near = page.blocks.slice(Math.max(0, index - NEARBY_BEFORE), index).map((b) => b.text.slice(-REACH))
        return sameSubject(about, m.quote, [...topic, ...near, m.quote].join(' '))
      }),
  )
}

function creditsAround(page: Page, from: number, to: number): Origin[] {
  const all = new Map<string, Origin>()
  for (const block of page.blocks.slice(Math.max(0, from), to))
    for (const sentence of block.text.split(/(?<=[.!?])\s+(?=[A-Z"'“‘])/)) for (const c of creditsIn(sentence)) all.set(c.id, c)
  return [...all.values()]
}

const isRow = (text: string) => text.includes(' | ')

/** "As per the CPCB, the waste generated is given below:" names the source of the table right under it. */
function tableCredit(page: Page, m: Match): { origin: Origin; quote: string } | null {
  let above = m.block
  while (above >= 0 && isRow(page.blocks[above]!.text)) above--
  const intro = page.blocks[above]?.text
  if (above === m.block || !intro || !/:\s*$/.test(intro)) return null
  const sentence = sentenceAt(intro, intro.length - 1, intro.length).slice(-REACH * 2)
  const credits = creditsIn(sentence)
  // A second name in the sentence leaves doubt about whose table it is.
  const known = credits.length === 1 && namesIn(sentence).length === 1 && PUBLISHERS.some((p) => p.id === credits[0]!.id)
  return known ? { origin: credits[0]!, quote: `${sentence} … ${m.quote}` } : null
}

/** Works out who produced a number, starting from one link. It proves the answer from page text or says it cannot. */
export async function traceLink(url: string, claim: Claim, open: Opener, seen: readonly string[] = []): Promise<Trace> {
  const { status, page, finalUrl, paper } = await open(url)
  const result = (label: Label, reason: Reason | null, origin: Origin | null, steps: Step[]): Trace => ({ url, label, status, reason, origin, steps })
  if (!page) return result('unknown', 'not-opened', null, [])

  const found = findClaim(claim, page)
  const first = found[0]
  if (!first) return result('unknown', 'number-missing', null, [])
  const step = (m: Match): Step => ({ url: finalUrl, quote: m.quote })

  // 1. The sentence with the number names its source.
  const credited = found.map((m) => ({ m, credits: creditsIn(m.quote) }))
  const names = new Set(credited.flatMap((c) => c.credits.map((o) => o.id)))
  const named = credited.find((c) => c.credits.length > 0)
  if (named && names.size === 1) return result('proved', null, named.credits[0]!, [step(named.m)])
  if (named) return result('likely', 'several-credits', named.credits[0]!, [step(named.m)])

  const cited = found.map((m) => ({ m, origin: citationIn(m.quote) })).filter((c) => c.origin)
  if (cited.length && new Set(cited.map((c) => c.origin!.id)).size === 1 && !paper) return result('proved', null, cited[0]!.origin, [step(cited[0]!.m)])

  // 2. A paper's own abstract reports it. Its background section repeats earlier work.
  if (paper) {
    const finding = found.find((m) => !BACKGROUND.test(page.blocks[m.block]!.text))
    return finding ? result('proved', null, paper, [step(finding)]) : result('likely', 'background', paper, [step(first)])
  }

  for (const m of found) {
    const table = tableCredit(page, m)
    if (table) return result('proved', null, table.origin, [{ url: finalUrl, quote: table.quote }])
  }

  // 3. The page belongs to the publisher and credits nobody else for the number.
  const owner = publisherOfSite(finalUrl)
  if (owner) {
    // If any mention of the number points to other work, the site may only be repeating it.
    const other = found.find((m) => OTHER_WORK.test(m.quote))
    const own = other ? undefined : found.find((m) => !m.footnote)
    return result(own ? 'proved' : 'likely', own ? null : other ? 'other-work' : 'footnote', { id: owner.id, name: owner.name }, [step(own ?? other ?? first)])
  }

  // 4. The sentence links to a page that has the same number and a proved source.
  const visited = [...seen, url, finalUrl]
  if (seen.length < MAX_HOPS * 2)
    for (const m of found)
      for (const link of m.links) {
        if (visited.includes(link)) continue
        const next = await traceLink(link, claim, open, visited)
        if (next.label === 'proved') return result('proved', null, next.origin, [step(m), ...next.steps])
      }

  // 5. "The report said", on a page that has credited only one publisher so far.
  const spoken = found.find((m) => THE_REPORT_SAID.test(m.quote))
  if (spoken) {
    const credits = creditsAround(page, 0, spoken.block + 1)
    if (credits.length === 1) return result('proved', null, credits[0]!, [step(spoken)])
  }

  // 6. The page names a research paper elsewhere, and that paper's own record reports the same number.
  if (seen.length === 0) {
    const papers = [...new Set(page.blocks.flatMap((b) => b.links.map((l) => l.url)).filter((u) => paperId(u)))].slice(0, MAX_PAPERS)
    const traced = (await Promise.all(papers.map((u) => traceLink(u, claim, open, visited)))).filter((t) => t.label === 'proved' && /^(?:doi|pmid):/.test(t.origin?.id ?? ''))
    if (new Set(traced.map((t) => t.origin!.id)).size === 1) return result('proved', null, traced[0]!.origin, [step(first), ...traced[0]!.steps])
  }

  // 7. A credit close by is a hint, never proof.
  for (const m of found) {
    const near = creditsAround(page, m.block - NEARBY_BEFORE, m.block + NEARBY_AFTER + 1)
    if (near.length === 1) return result('likely', 'credit-nearby', near[0]!, [step(m)])
  }
  return result('unknown', 'no-credit', null, [step(first)])
}
