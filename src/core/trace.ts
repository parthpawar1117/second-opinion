import { citationIn, creditsIn, namesIn, type Origin } from './credit'
import type { Page } from './extract'
import { findNumbers, sameNumber, type FoundNumber } from './numbers'
import type { OpenResult, OpenStatus } from './open-page'
import { hasOwnSum, isSpeech, ownReport } from './own'
import { paperId } from './papers'
import { PUBLISHERS, publisherOfSite } from './publishers'
import { sameSubject, subjectWords } from './subject'
import { sentenceAt, sentenceRange } from './text'

export type Label = 'proved' | 'likely' | 'unknown'
export type Reason = 'not-opened' | 'number-missing' | 'not-in-summary' | 'other-number' | 'no-credit' | 'several-credits' | 'credit-nearby' | 'background' | 'footnote' | 'other-work' | 'speech'
export type Opener = (url: string) => Promise<OpenResult>
export type Claim = Pick<FoundNumber, 'value' | 'step' | 'kind'> & {
  /** The AI's own words, used to check that a page means the same thing. */
  about?: string
  /** The other end, when the AI gave a range. */
  or?: Pick<FoundNumber, 'value' | 'step' | 'kind'>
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
  /** A study wrote the percent this way: 14% higher as "1.14". */
  ratio?: string
}

interface Match {
  block: number
  value: number
  /** The paragraph's text before the sentence. */
  before: string
  quote: string
  links: string[]
  /** A footnote mark follows the number. */
  footnote: boolean
  /** The reference after the number, when there is exactly one: 1 for "322 million people (1)". */
  reference: number | null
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
/** "(1)", "[12]" or "(1, 3–5)", written as plain text. */
const PLAIN_NOTE = /[([]\d{1,3}(?:\s*[,–-]\s*\d{1,3})*[)\]]/g
/** Words that show the site is reporting work done by others. */
const OTHER_WORK = /\b(?:stud(?:y|ies)|authors?|researchers?|scientists?|experts|working group|et al|meta-analys[ie]s|journal)\b/i
const BACKGROUND = /^(?:background|context|introduction|importance|objectives?|aims?|purpose)\b/i
const THE_REPORT_SAID =
  /\b(?:the|this|that)\s+(?:same\s+|latest\s+)?(?:report|study|survey|ministry|agency|bureau|board|department|council|analysis|paper|authors?)(?:\s+(?:has|have|also))*\s+(?:said|says|mentions|mentioned|stated|states|noted|notes|found|finds|show(?:s|ed)|estimate[sd]?|revealed|reveals|added|puts?)\b/i

function matches(claim: Claim, n: FoundNumber): boolean {
  if (sameNumber(claim, n)) return true
  if (claim.or && matches({ ...claim, ...claim.or, or: undefined }, n)) return true
  // "29.6 lakhs" without the rupee sign. Three digits or more, so it is unlikely to be about something else.
  const digits = Math.round((claim.value / claim.step) * 10)
  if (claim.kind === 'money:INR' && n.kind === 'count' && /lakh|crore/i.test(n.raw) && digits >= 100) return sameNumber({ ...claim, kind: 'count' }, n)
  // Tables often leave the unit in the heading, so a long exact number may match without one.
  const exact = n.kind === 'count' && n.step <= 1 && n.value >= 10_000
  return exact && ['mass', 'volume'].includes(claim.kind) && sameNumber({ ...claim, kind: 'count' }, n)
}

/** "4.99M" as a heading, with "in USD" on the next line. Three digits or more, so it is unlikely to be about something else. */
function moneyNearby(claim: Claim, n: FoundNumber, page: Page, index: number): boolean {
  const sign = SIGNS[claim.kind]
  if (!sign || n.kind !== 'count' || n.value < 10_000 || Math.round((claim.value / claim.step) * 10) < 100) return false
  if (!sameNumber({ ...claim, kind: 'count' }, n)) return false
  const { text } = page.blocks[index]!
  return sign.test(text.slice(Math.max(0, n.start - REACH), n.end + REACH)) || (text.length <= 20 && sign.test(page.blocks[index + 1]?.text.slice(0, REACH) ?? ''))
}
const SIGNS: Record<string, RegExp> = { 'money:INR': /₹|\b(?:INR|Rs|rupees?)\b/i, 'money:USD': /\$|\b(?:USD|dollars?)\b/i }

const isRow = (text: string) => text.includes(' | ')

/** "41.7" under a heading such as "Rate (%)". Whole numbers are too common to trust. */
function percentInTable(claim: Claim, n: FoundNumber, page: Page, index: number): boolean {
  if (claim.kind !== 'percent' || n.kind !== 'count' || n.value !== claim.value || Number.isInteger(n.value) || !isRow(page.blocks[index]!.text)) return false
  let top = index
  while (top > 0 && isRow(page.blocks[top - 1]!.text)) top--
  return top < index && /%|\bper ?cent/i.test(page.blocks[top]!.text)
}

function findClaim(claim: Claim, page: Page): Match[] {
  // Four or more exact digits do not turn up by chance, so only rounder numbers need the subject check.
  const digits = Math.round(claim.value / claim.step).toString().replace(/0+$/, '').length
  const about = digits >= 4 ? new Set<string>() : subjectWords(claim.about ?? '')
  const topic = [page.title, ...page.blocks.slice(0, 5).map((b) => b.text.slice(0, REACH))]
  return page.blocks.flatMap((block, index) =>
    findNumbers(block.text)
      .filter((n) => matches(claim, n) || percentInTable(claim, n, page, index) || moneyNearby(claim, n, page, index))
      .map((n) => {
        const range = sentenceRange(block.text, n.start, n.end)
        const from = Math.max(range[0], n.start - REACH)
        const to = Math.min(range[1], n.end + REACH)
        const notes = block.text.slice(n.end, to).match(PLAIN_NOTE) ?? []
        return {
          block: index,
          value: n.value,
          before: block.text.slice(0, from),
          quote: sentenceAt(block.text.slice(from, to), n.start - from, n.end - from),
          links: block.links.filter((l) => l.start >= from && l.start < to).map((l) => l.url),
          footnote: block.links.some((l) => l.start > n.start && l.start <= to && FOOTNOTE.test(l.text.trim())) || notes.length > 0 || WORD_WITH_NOTE.test(block.text.slice(n.end, to)),
          reference: notes.length === 1 && /^\W\d+\W$/.test(notes[0]!) ? Number(notes[0]!.slice(1, -1)) : null,
        }
      })
      .filter((m) => {
        const near = page.blocks.slice(Math.max(0, index - NEARBY_BEFORE), index).map((b) => b.text.slice(-REACH))
        return sameSubject(about, m.quote, [...topic, ...near, m.quote].join(' '))
      }),
  )
}

const MIN_WHOLE_PAGE = 1500
/** In long reports the number may sit in a table that we read badly. */
const MAX_SURE_PAGE = 60_000
const IN_WORDS = /\b(?:half|third|quarter|fifth|tenth|double[sd]?|twice|(?:one|two|three|four|six|seven|eight|nine) (?:in|out of) )/i

const PLACE_OR_TIME = /\b(?:worldwide|world|globally?|nationwide|annually|yearly|daily|every|each|full|time|new|current|currently|total|across|around)\b/gi
/** What a number counts: "jobs" in "92 million current jobs". */
const nounsAfter = (text: string, end: number) => subjectWords((/^(?:[\s*_-]+[\p{L}'’-]+){1,3}/u.exec(text.slice(end, end + 60))?.[0] ?? '').replace(PLACE_OR_TIME, ' '))

/**
 * The sentences, two at most, that show the page gives a different number for the same thing.
 * Our reader can miss a number, so any sign that it may be there in another form gives none.
 */
function otherNumber(claim: Claim, page: Page): string[] {
  const text = page.blocks.map((b) => b.text).join('\n')
  const about = subjectWords(claim.about ?? '')
  if (text.length < MIN_WHOLE_PAGE || text.length > MAX_SURE_PAGE || claim.or || about.size < 2) return []

  const digits = String(Math.round(claim.value / claim.step)).replace(/0+$/, '')
  const joined = text.replace(/(?<=\d)[ ,.](?=\d)/g, '')
  if (digits.length >= 3 && joined.includes(digits)) return []
  const inTables = page.blocks.filter((b) => isRow(b.text)).flatMap((b) => findNumbers(b.text))
  if (inTables.some((n) => [1, 1e3, 1e5, 1e6, 1e7, 1e9].some((unit) => n.value === claim.value / unit))) return []
  if (claim.kind === 'percent') {
    // 16% higher can be written as a ratio of 1.16, and 16% lower as 0.84.
    const ratios = [1 + claim.value / 100, 1 - claim.value / 100].map((r) => r.toFixed(2))
    if (IN_WORDS.test(text) || ratios.some((r) => text.includes(r))) return []
  }

  // The page may give the same figure for a week or a year instead of a day.
  const all = page.blocks.flatMap((b) => findNumbers(b.text)).filter((n) => n.kind === claim.kind && n.value > 0)
  const times = (n: FoundNumber) => Math.max(n.value / claim.value, claim.value / n.value)
  if (all.some((n) => [7, 12, 30, 52, 365].some((t) => Math.abs(times(n) / t - 1) < 0.02))) return []

  // "More than 47,000" is 47,187 rounded, not a different number.
  if (all.some((n) => times(n) < 1.02)) return []

  const said = claim.about ?? ''
  const counted = findNumbers(said).filter((n) => sameNumber(claim, n)).map((n) => nounsAfter(said, n.end))
  const nouns = new Set(counted.flatMap((c) => [...c]))
  const needed = claim.kind === 'count' ? 1 : claim.kind === 'percent' ? 3 : 2

  const close: { quote: string; value: number; shared: number; distance: number }[] = []
  for (const block of page.blocks)
    for (const n of findNumbers(block.text)) {
      if (n.kind !== claim.kind || n.value <= 0) continue
      const distance = Math.abs(Math.log10(n.value / claim.value))
      if (distance > 1.5) continue
      if (claim.kind === 'count' && ![...nounsAfter(block.text, n.end)].some((w) => nouns.has(w))) continue
      const quote = sentenceAt(block.text, n.start, n.end)
      const words = subjectWords(quote)
      const shared = [...about].filter((w) => words.has(w)).length
      if (quote.length <= REACH * 2 && shared >= needed) close.push({ quote, value: n.value, shared, distance })
    }
  close.sort((a, b) => b.shared - a.shared || a.distance - b.distance)
  // The AI may have linked this page for another number in its answer.
  if (close.some((c) => findNumbers(said).some((n) => sameNumber(n, { ...claim, value: c.value })))) return []
  const second = close.find((c) => c.value !== close[0]!.value && c.quote !== close[0]!.quote)
  return [close[0], second].flatMap((c) => c?.quote ?? [])
}

function creditsAround(page: Page, from: number, to: number): Origin[] {
  const all = new Map<string, Origin>()
  for (const block of page.blocks.slice(Math.max(0, from), to))
    for (const sentence of block.text.split(/(?<=[.!?])\s+(?=[A-Z"'“‘])/)) for (const c of creditsIn(sentence)) all.set(c.id, c)
  return [...all.values()]
}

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

/** "Source: Bureau of Immigration", right under the table. */
function sourceUnder(page: Page, m: Match): { origin: Origin; quote: string } | null {
  let below = m.block
  while (isRow(page.blocks[below]?.text ?? '')) below++
  const line = page.blocks[below]?.text.trim() ?? ''
  if (below === m.block || line.length > REACH || !/^\W*(?:data\s+)?sources?\s*[:–-]/i.test(line)) return null
  const credits = creditsIn(line)
  return credits.length === 1 && namesIn(line).length === 1 && !/[;]/.test(line) ? { origin: credits[0]!, quote: `${m.quote} … ${line}` } : null
}

/** "322 million people (1)", where reference 1 at the end of the page names one known publisher. */
function referenceCredit(page: Page, m: Match): { origin: Origin; quote: string } | null {
  const list = page.blocks.map((b) => /^\W*references\W*$/i.test(b.text)).lastIndexOf(true)
  if (m.reference === null || list < m.block) return null
  const line = page.blocks.slice(list + 1).map((b) => b.text.trim()).find((t) => new RegExp(`^\\W?${m.reference}[).\\]]\\s`).test(t))
  const ids = line ? namesIn(line).filter((id) => PUBLISHERS.some((p) => p.id === id)) : []
  const known = ids.length === 1 ? PUBLISHERS.find((p) => p.id === ids[0]) : undefined
  return known ? { origin: { id: known.id, name: known.name }, quote: `${m.quote} … ${line!.slice(0, REACH)}` } : null
}

const RATIO_WORD = /\b(?:ratios?|relative risks?|effect sizes?|[am]?[HOR]R)\b/

/** Studies write "14% higher" as 1.14 and "25% lower" as 0.75. The edges of a margin of error do not count. */
function asRatio(claim: Claim, page: Page): { quote: string; ratio: string } | null {
  if (claim.kind !== 'percent' || !Number.isInteger(claim.value) || claim.value >= 100) return null
  const said = claim.about ?? ''
  const lower = /\b(?:lower|less|reduc\w+|decreas\w+|cuts?|fewer|protect\w*)\b/i.test(said)
  const higher = /\b(?:higher|more|rais\w+|increas\w+|greater|added)\b/i.test(said)
  const wanted = [...(lower && !higher ? [] : [1 + claim.value / 100]), ...(higher && !lower ? [] : [1 - claim.value / 100])].map((r) => r.toFixed(2))
  for (const { text } of page.blocks) {
    if (BACKGROUND.test(text)) continue
    for (const m of text.matchAll(/(?<![\d.·])[01][.·]\d{2}(?![\d%])/g)) {
      const end = m.index + m[0].length
      const [ratio, before, after] = [m[0].replace('·', '.'), text.slice(0, m.index), text.slice(end)]
      if (!wanted.includes(ratio) || /(?:\bCI\b[^\d]{0,4}|\d\s*(?:to|[-–—,])\s*)$/i.test(before) || /^\s*(?:to|[-–—])\s*\d/i.test(after)) continue
      const near = sentenceAt(text, m.index, end).length > REACH ? text.slice(Math.max(0, m.index - REACH), end + 20) : sentenceAt(text, m.index, end)
      if (RATIO_WORD.test(near)) return { quote: sentenceAt(text, m.index, end).slice(0, REACH * 2), ratio }
    }
  }
  return null
}

const knownAs = (name: string) => PUBLISHERS.find((p) => p.name === name || p.aliases.includes(name))
const SURVEY_DONE = /\b(?:survey|census)\b.*\b(?:was|were|is)\s+(?:conducted|carried out)\b/i

/** "Revenue to grow 6%: Nasscom", or a heading such as "NSS Report No. 587". The page must credit nobody else. */
function reportCredit(page: Page): Origin | null {
  const afterColon = /:\s+([^:]+)$/.exec(page.title)?.[1]?.split(/\s*[,|–—]\s*|\s-\s/)[0]?.trim()
  const heading = page.blocks.slice(0, 5).map((b) => b.text.trim()).filter((t) => t.length <= 200)
  const reports = PUBLISHERS.filter((p) =>
    heading.some((t) => p.aliases.some((a) => t.toLowerCase().startsWith(a.toLowerCase()) && (/(?:survey|census)$/i.test(a) || /^\s+(?:report|survey|census)\b/i.test(t.slice(a.length))))),
  )
  const about = (afterColon && knownAs(afterColon)) || (reports.length === 1 ? reports[0] : undefined)
  if (!about || creditsAround(page, 0, page.blocks.length).some((c) => c.id !== about.id)) return null
  return { id: about.id, name: about.name }
}

/** "The National Sample Survey was conducted in 2025. … Coverage rose to 47.4%." in one paragraph that names nobody else. */
function surveyCredit(page: Page, m: Match): Origin | null {
  const sentence = m.before.split(/(?<=[.!?])\s+(?=[A-Z])/).find((s) => SURVEY_DONE.test(s))
  const names = sentence ? namesIn(page.blocks[m.block]!.text) : []
  const known = names.length === 1 ? PUBLISHERS.find((p) => p.id === names[0]) : undefined
  return known && namesIn(sentence!).length === 1 ? { id: known.id, name: known.name } : null
}

/** Works out who produced a number, starting from one link. It proves the answer from page text or says it cannot. */
export async function traceLink(url: string, claim: Claim, open: Opener, seen: readonly string[] = []): Promise<Trace> {
  const { status, page, finalUrl, paper } = await open(url)
  const result = (label: Label, reason: Reason | null, origin: Origin | null, steps: Step[]): Trace => ({ url, label, status, reason, origin, steps })
  if (!page) return result('unknown', 'not-opened', null, [])

  const found = findClaim(claim, page)
  const first = found[0]
  if (!first) {
    if (paper) {
      const written = asRatio(claim, page)
      if (written) return { ...result('proved', null, paper, [{ url: finalUrl, quote: written.quote }]), ratio: written.ratio }
      return result('unknown', 'not-in-summary', null, [])
    }
    const instead = otherNumber(claim, page)
    return instead.length ? result('unknown', 'other-number', null, instead.map((quote) => ({ url: finalUrl, quote }))) : result('unknown', 'number-missing', null, [])
  }
  const step = (m: Match): Step => ({ url: finalUrl, quote: m.quote })

  // 1. The sentence with the number names its source.
  const creditsOf = (m: Match): Origin[] => {
    const own = ownReport(finalUrl, m.quote)
    const credits = creditsIn(m.quote)
    // "IBM's 2025 Cost of a Data Breach Report" names one source, not two.
    return own && !namesIn(m.quote).some((id) => id !== own.id && !id.startsWith('name:')) ? [own] : credits
  }
  const everyCredit = found.map((m) => ({ m, credits: creditsOf(m) })).filter((c) => c.credits.length > 0)
  // 37.9% rounds to 38%. If the page credits both, the one written as 38% is the number we want.
  const exact = everyCredit.filter(({ m }) => Math.abs(m.value - claim.value) <= Math.abs(claim.value) * 1e-9)
  const credited = exact.length ? exact : everyCredit
  const names = new Set(credited.flatMap((c) => c.credits.map((o) => o.id)))
  const named = credited[0]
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
    const table = tableCredit(page, m) ?? sourceUnder(page, m) ?? referenceCredit(page, m)
    if (table) return result('proved', null, table.origin, [{ url: finalUrl, quote: table.quote }])
  }

  // A paper linked on the page, whose own record reports the same number.
  const linkedPaper = async (): Promise<Trace | null> => {
    if (seen.length > 0) return null
    const papers = [...new Set(page.blocks.flatMap((b) => b.links.map((l) => l.url)).filter((u) => paperId(u)))].slice(0, MAX_PAPERS)
    const traced = (await Promise.all(papers.map((u) => traceLink(u, claim, open, [...seen, url, finalUrl])))).filter((t) => t.label === 'proved' && /^(?:doi|pmid):/.test(t.origin?.id ?? ''))
    return new Set(traced.map((t) => t.origin!.id)).size === 1 ? result('proved', null, traced[0]!.origin, [step(first), ...traced[0]!.steps]) : null
  }

  // 3. The page belongs to the publisher and credits nobody else for the number.
  const owner = publisherOfSite(finalUrl)
  if (owner) {
    // If any mention of the number points to other work, the site may only be repeating it.
    const other = found.find((m) => OTHER_WORK.test(m.quote))
    const paperBehind = other && (await linkedPaper())
    if (paperBehind) return paperBehind
    const own = other ? undefined : found.find((m) => !m.footnote)
    if (own && isSpeech(page)) return result('likely', 'speech', { id: owner.id, name: owner.name }, [step(own)])
    return result(own ? 'proved' : 'likely', own ? null : other ? 'other-work' : 'footnote', { id: owner.id, name: owner.name }, [step(own ?? other ?? first)])
  }

  // 4. The sentence links to a page that has the same number and a proved source.
  const visited = [...seen, url, finalUrl]
  let passedOn: Trace | null = null
  if (seen.length < MAX_HOPS * 2)
    for (const m of found)
      for (const link of m.links) {
        if (visited.includes(link)) continue
        const next = await traceLink(link, claim, open, visited)
        if (next.label === 'proved') return result('proved', null, next.origin, [step(m), ...next.steps])
        if (next.label === 'likely' || next.reason === 'no-credit') passedOn ??= result(next.label, next.reason, next.origin, [step(m), ...next.steps])
      }

  // 5. "The report said", on a page that has credited only one publisher so far.
  const spoken = found.find((m) => THE_REPORT_SAID.test(m.quote))
  if (spoken) {
    const credits = creditsAround(page, 0, spoken.block + 1)
    if (credits.length === 1) return result('proved', null, credits[0]!, [step(spoken)])
  }

  // 6. The page is about one report, or the paragraph is about one survey.
  for (const m of found) {
    const survey = surveyCredit(page, m)
    if (survey) return result('proved', null, survey, [{ url: finalUrl, quote: `${m.before.trim().slice(-REACH)} ${m.quote}` }])
  }
  const report = reportCredit(page)
  if (report) return result('proved', null, report, [step(first)])

  // The site names its own report close by, and the page credits nobody else.
  for (const m of found) {
    const near = page.blocks.slice(Math.max(0, m.block - NEARBY_BEFORE), m.block + NEARBY_AFTER + 1)
    const line = near.map((b) => b.text).find((t) => ownReport(finalUrl, t))
    const own = line && ownReport(finalUrl, line)
    const others = creditsAround(page, 0, page.blocks.length).filter((c) => own && c.id !== own.id && !/^name:.*\b(?:reports?|survey|index|study)$/.test(c.id))
    const rival = own && namesIn(m.quote).some((id) => id !== own.id && !id.startsWith('name:'))
    if (own && !rival && others.length === 0) return result('proved', null, own, [{ url: finalUrl, quote: `${m.quote} … ${line.slice(0, REACH)}` }])
  }

  // 7. The page names a research paper elsewhere.
  const behind = hasOwnSum(page) ? null : await linkedPaper()
  if (behind) return behind

  // 8. The number came from the linked page, so a name near it here is not a hint.
  if (passedOn) return passedOn

  // 9. A credit close by is a hint, never proof.
  for (const m of found) {
    const near = creditsAround(page, m.block - NEARBY_BEFORE, m.block + NEARBY_AFTER + 1)
    if (near.length === 1) return result('likely', 'credit-nearby', near[0]!, [step(m)])
  }
  return result('unknown', 'no-credit', null, [step(first)])
}
