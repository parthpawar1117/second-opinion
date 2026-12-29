import { readAnswer } from '../src/core/answer'
import type { Origin } from '../src/core/credit'
import { PUBLISHERS } from '../src/core/publishers'
import type { Label, Reason } from '../src/core/trace'

/** One link: its real source, read from the page, next to what the tool said. */
export interface Checked {
  question: string
  ai: string
  /** Who made the number. "A = B" gives two names for one source. "none" means the page does not show it. "?" means the page could not be checked by reading. */
  truth: string
  label: Label
  origin: Origin | null
  reason: Reason | null
}
export interface Score {
  links: number
  right: number
  /** The worst mistake: a source marked Proved that is not the real one. */
  wrong: Checked[]
  /** The page shows its source, but the tool did not prove it. */
  missed: number
  /** The page shows no source, and the tool said so. */
  rightlyUnproved: number
  unchecked: number
  /** Two answers joined as one source although their real sources differ. */
  wrongJoins: [Checked, Checked][]
}

const plain = (s: string) => s.trim().toLowerCase().replace(/^(?:the|doi:|https?:\/\/(?:dx\.)?doi\.org\/)\s*/, '').replace(/\s+/g, ' ')

/** Gives every known name of a publisher the same id. */
function idOf(name: string): string {
  const wanted = plain(name)
  return PUBLISHERS.find((p) => p.id === wanted || p.aliases.some((a) => plain(a) === wanted))?.id ?? wanted
}
const idsOf = (truth: string) => truth.split(' = ').map(idOf)
const matches = (truth: string, origin: Origin) => idsOf(truth).some((id) => id === plain(origin.id) || id === idOf(origin.name))
const sameTruth = (a: string, b: string) => a !== 'none' && idsOf(a).some((id) => idsOf(b).includes(id))

export function score(rows: Checked[]): Score {
  const result: Score = { links: rows.length, right: 0, wrong: [], missed: 0, rightlyUnproved: 0, unchecked: 0, wrongJoins: [] }
  for (const row of rows) {
    if (!row.truth.trim()) throw new Error(`No hand check for ${row.ai}, question ${row.question}`)
    if (row.truth === '?') result.unchecked++
    else if (row.label === 'proved' && row.origin) matches(row.truth, row.origin) ? result.right++ : result.wrong.push(row)
    else row.truth === 'none' ? result.rightlyUnproved++ : result.missed++
  }
  const proved = rows.filter((r) => r.label === 'proved' && r.origin && r.truth !== '?')
  proved.forEach((a, i) => {
    for (const b of proved.slice(i + 1))
      if (a.question === b.question && a.ai !== b.ai && a.origin!.id === b.origin!.id && !sameTruth(a.truth, b.truth)) result.wrongJoins.push([a, b])
  })
  return result
}

const AI_LINE = /^[\s#*=_-]*(ChatGPT|Gemini|Perplexity|Claude|Copilot|Grok)[\s:*=_-]*$/i

/** Splits a file of saved answers. Each AI starts with its name on its own line; questions are numbered 1, 2, 3. */
export function splitAnswers(text: string): { ai: string; question: string; text: string }[] {
  const parts: { ai: string; question: string; text: string }[] = []
  let ai = ''
  let next = 1
  for (const line of text.split(/\r?\n/)) {
    const name = AI_LINE.exec(line)?.[1]
    if (name) {
      ai = name
      next = 1
      continue
    }
    const number = /^[\s#*]*(\d{1,2})[.)\\]/.exec(line)?.[1]
    if (ai && Number(number) === next) parts.push({ ai, question: String(next++), text: line })
    else if (ai && next > 1) parts.at(-1)!.text += `\n${line}`
  }
  return parts
}

export type SheetRow = { question: string; ai: string; picked: string; number: string; url: string; truth: string; note: string; about: string }

export function sheetRows(text: string): SheetRow[] {
  return splitAnswers(text).flatMap((part) => {
    const answer = readAnswer(part.text.replace(/^[\s#*]*\d{1,2}[.)\\]+/, ''))
    const picked = answer.main?.raw ?? ''
    const about = part.text.replace(/\s+/g, ' ').trim().slice(0, 2000)
    return answer.links.map(({ url }) => ({ question: part.question, ai: part.ai, picked, number: picked, url, truth: '', note: '', about }))
  })
}

export function writeCsv(rows: Record<string, string>[]): string {
  const keys = Object.keys(rows[0] ?? {})
  const cell = (s: string) => `"${s.replace(/"/g, '""')}"`
  // The first character tells Excel the file is UTF-8, so the rupee sign survives.
  return `\uFEFF${[keys, ...rows.map((r) => keys.map((k) => r[k] ?? ''))].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`
}

export function readCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]
  for (const m of text.replace(/^\uFEFF/, '').matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1)!.push(m[1]?.replace(/""/g, '"') ?? m[2] ?? '')
    if (m[3] === '' ) break
    if (m[3] !== ',') rows.push([])
  }
  const [keys = [], ...body] = rows.filter((r) => r.some((c) => c !== ''))
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ''])))
}
