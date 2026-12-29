import { blank } from './text'

export interface FoundNumber {
  /** Value in the base unit of its kind: plain count, percent, tonnes, millilitres, minutes, years or currency. */
  value: number
  /** Size of the last digit written. "1.85 lakh" is precise to 1,000. */
  step: number
  kind: string
  raw: string
  start: number
  end: number
}

const SCALES: Record<string, number> = {
  thousand: 1e3, k: 1e3, m: 1e6, b: 1e9, lakh: 1e5, lakhs: 1e5, million: 1e6, mn: 1e6,
  crore: 1e7, crores: 1e7, cr: 1e7, billion: 1e9, bn: 1e9, trillion: 1e12,
  'lakh crore': 1e12,
}

const UNITS: [RegExp, string, number][] = [
  [/^(?:percentage points?|pp)$/i, 'points', 1],
  [/^(?:%|per ?cent)$/i, 'percent', 1],
  [/^(?:(?:metric )?ton(?:ne)?s?)$/i, 'mass', 1],
  [/^(?:kg|kgs|kilograms?|kilogrammes?)$/i, 'mass', 1e-3],
  [/^(?:ml|millilit(?:er|re)s?)$/i, 'volume', 1],
  [/^(?:l|lit(?:er|re)s?)$/i, 'volume', 1e3],
  [/^(?:h|hrs?|hours?)$/i, 'time', 60],
  [/^(?:mins?|minutes?)$/i, 'time', 1],
  [/^(?:years?|yrs?)$/i, 'years', 1],
]

const CURRENCIES: [RegExp, string][] = [
  [/^(?:₹|rs\.?|inr)$/i, 'INR'],
  [/^(?:us\$|\$|usd)$/i, 'USD'],
  [/^€$/, 'EUR'],
  [/^£$/, 'GBP'],
]

const MONTH =
  '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'

/** Things written with digits that are never the answer to "how much?". */
const NOT_NUMBERS: RegExp[] = [
  /https?:\/\/\S+/gi,
  /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?\d{1,3}[.)](?=\s)/gm,
  /\[\d{1,3}\]/g,
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\b\\.?(?:,?\\s+\\d{4})?`, 'gi'),
  new RegExp(`\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?!,\\d)(?:,?\\s+\\d{4})?`, 'g'),
  /\b(?:19|20)\d{2}\s?[-–—/]\s?(?:(?:19|20)\d{2}|\d{2})\b(?!\s*(?:%|per ?cent))/g,
  /\bFY\s?\d{2,4}(?:\s?[-–—/]\s?(?:FY\s?)?\d{2,4})?\b/gi,
  /\b\d{1,3}[\s-]*years?[\s-]*old\b/gi,
  /\bage[ds]?(?:\s+(?:group|of|between|over|under|from))*\s+\d{1,3}(?:\s?(?:[-–—]|to|and)\s?\d{1,3})?(?:\+|\s+(?:and|or)\s+(?:older|over|above|younger))?/gi,
  /(?<![A-Za-z])(?!(?:Rs|INR|USD|US)\b)(?!Rs\d)[A-Za-z]+-?\d[\w.]*/g,
]

const NUMBER = new RegExp(
  String.raw`(?<![\w.,])(?:(₹|Rs\.?|INR|US\$|USD|\$|€|£)\s*)?` +
    String.raw`(\d{1,3}(?:,\d{2,3})+|\d+)(\.\d+)?` +
    String.raw`(?:[\s-]*(lakh crore|thousand|lakhs?|million|mn|crores?|cr|billion|bn|trillion|k|m|b)(?![A-Za-z]))?` +
    String.raw`(?:[\s-]*(percentage points?|pp|%|per ?cent|(?:metric )?ton(?:ne)?s?|kgs?|kilogram(?:me)?s?|ml|millilit(?:er|re)s?|lit(?:er|re)s?|l|hours?|hrs?|h|minutes?|mins?|years?|yrs?)(?![A-Za-z]))?`,
  'gi',
)

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const WORD_NUMBER = /\b(one|two|three|four|five|six|seven|eight|nine|ten)[\s-]+(lakh crore|lakh|million|crore|billion|trillion)\b/gi
/** "A million bottles a minute". Not "half a million", "a million and a half" or "one in a million". */
const A_MILLION = /(?<!\b(?:half|quarter|quarters|third|thirds|tenth|of|in|times)\s)\ban?\s+(lakh|million|crore|billion|trillion)\b(?!\s+and\s+a\b|\s+times\b)/gi

const MINUTES_AFTER_HOURS = /^(?:\s*(?:,|and)?\s*)(\d{1,2})\s*(?:minutes?|mins?|m)(?![A-Za-z])/i

const RANGE = /^\s*(?:[-–—]|to)\s*$/i

export function findNumbers(text: string): FoundNumber[] {
  const visible = NOT_NUMBERS.reduce(blank, text)
  const found: FoundNumber[] = []
  /** The last number, if it was written without a scale or unit. "29.6" in "₹29.6–39.5 lakh" gets them from the next one. */
  let open: { n: FoundNumber; plain: number; currency: string } | null = null

  for (const m of visible.matchAll(NUMBER)) {
    const [whole, currency, digits = '', decimals = '', scaleWord, unitWord] = m
    const start = m.index
    let end = start + whole.length
    const next = visible.slice(end, end + 1)
    // "4.99M" is millions, but "25m" may be metres.
    if (scaleWord === 'm' || scaleWord === 'b') continue
    if (/[A-Za-z]/.test(next) || found.some((f) => start < f.end)) continue

    const plain = Number(digits.replace(/,/g, '') + decimals)
    const bare = !currency && !scaleWord && !unitWord
    // "in 2019" is a year, but "about 2000 deaths" is not.
    const counted = /\b(?:about|around|nearly|almost|over|roughly)\s+$/i.test(visible.slice(0, start)) && /^\s+[a-z]{4,}/.test(visible.slice(end))
    if (bare && /^(?:19|20)\d{2}$/.test(digits) && !decimals && !counted) continue

    const unit = UNITS.find(([p]) => unitWord && p.test(unitWord))
    const money = CURRENCIES.find(([p]) => currency && p.test(currency))
    const factor = (scaleWord ? (SCALES[scaleWord.toLowerCase()] ?? 1) : 1) * (money ? 1 : (unit?.[2] ?? 1))
    let kind = money ? `money:${money[1]}` : (unit?.[1] ?? 'count')
    let raw = ''
    const from: typeof open = open && (scaleWord || unitWord) && open.plain < plain && RANGE.test(visible.slice(open.n.end, start)) ? open : null
    if (from) {
      if (from.currency && !currency) {
        kind = from.n.kind
        raw = `${from.currency}${text.slice(start, end)}`
      }
      const same = kind === from.n.kind || from.n.kind === 'count'
      if (same) Object.assign(from.n, { kind, value: from.plain * factor, step: from.n.step * factor, raw: text.slice(from.n.start, end) })
    }

    let value = plain * factor
    let step = 10 ** -Math.max(0, decimals.length - 1) * factor

    if (kind === 'time' && unit?.[2] === 60 && !decimals && !scaleWord) {
      const minutes = MINUTES_AFTER_HOURS.exec(visible.slice(end))
      if (minutes) {
        value += Number(minutes[1])
        step = 1
        end += minutes[0].length
      }
    }
    const n: FoundNumber = { value, step, kind, raw: raw || text.slice(start, end), start, end }
    found.push(n)
    open = !scaleWord && !unitWord ? { n, plain, currency: currency ?? '' } : null
  }
  for (const m of visible.matchAll(WORD_NUMBER)) {
    const scale = SCALES[m[2]!.toLowerCase()]!
    const [start, end] = [m.index, m.index + m[0].length]
    found.push({ value: (WORDS.indexOf(m[1]!.toLowerCase()) + 1) * scale, step: scale, kind: 'count', raw: text.slice(start, end), start, end })
  }
  for (const m of visible.matchAll(A_MILLION)) {
    const value = SCALES[m[1]!.toLowerCase()]!
    const [start, end] = [m.index, m.index + m[0].length]
    // Loosely meant, but "1.4 million" must not match it.
    found.push({ value, step: value / 10, kind: 'count', raw: text.slice(start, end), start, end })
  }
  return found.sort((a, b) => a.start - b.start)
}

/** True when two numbers agree once the more precise one is rounded like the other. */
export function sameNumber(a: Pick<FoundNumber, 'value' | 'step' | 'kind'>, b: Pick<FoundNumber, 'value' | 'step' | 'kind'>): boolean {
  if (a.kind !== b.kind) return false
  const allowed = Math.max(a.step, b.step) / 2
  const floatNoise = Math.max(Math.abs(a.value), Math.abs(b.value)) * 1e-9
  // Two numbers written equally precisely must be equal, not merely close.
  if (Math.abs(a.step - b.step) <= floatNoise) return Math.abs(a.value - b.value) <= floatNoise
  if (Math.abs(a.value - b.value) <= allowed + floatNoise) return true
  // "13,97,955" for 13,97,955.59: the decimals were cut off, not rounded. Only a long whole number is this exact.
  const [whole, exact] = a.step > b.step ? [a, b] : [b, a]
  return whole.step === 1 && whole.value >= 10_000 && Math.floor(exact.value) === whole.value
}
