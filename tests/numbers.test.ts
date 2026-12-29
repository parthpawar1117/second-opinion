import { describe, expect, it } from 'vitest'
import { findNumbers, sameNumber } from '../src/core/numbers'

const first = (text: string) => findNumbers(text)[0]

describe('findNumbers', () => {
  it.each([
    ['1,84,769 deaths', 184769, 'count'],
    ['184,769 deaths', 184769, 'count'],
    ['about 1.85 lakh a year', 185000, 'count'],
    ['17.63 lakh tonnes', 1763000, 'mass'],
    ['1,763,291 tonnes', 1763291, 'mass'],
    ['4.14 million tonnes', 4140000, 'mass'],
    ['89.8 million adults', 89800000, 'count'],
    ['8.98 crore Indian adults', 89800000, 'count'],
    ['₹22,495 crore', 224950000000, 'money:INR'],
    ['Rs. 22,495 crore', 224950000000, 'money:INR'],
    ['$14 billion', 14000000000, 'money:USD'],
    ['about 36.1% of women', 36.1, 'percent'],
    ['3.2 per cent', 3.2, 'percent'],
    ['0.002 mL', 0.002, 'volume'],
    ['0.002 millilitres of water', 0.002, 'volume'],
    ['0.002ml of direct water', 0.002, 'volume'],
    ['4.95 hours per day', 297, 'time'],
    ['8 hours 19 minutes', 499, 'time'],
    ['8h 19m', 499, 'time'],
    ['6 h 26 min', 386, 'time'],
    ['18 minutes less sleep', 18, 'time'],
    ['about 2000 deaths occur', 2000, 'count'],
    ['more than two million deaths', 2_000_000, 'count'],
    ['Three lakh crore', 3e12, 'count'],
  ])('reads %s', (text, value, kind) => {
    expect(first(text)?.value).toBeCloseTo(value, 6)
    expect(first(text)?.kind).toBe(kind)
  })

  it.each([
    ['a plain year', 'published in 2025 by the ministry'],
    ['a financial year', 'during FY 2024-25 and 2023–24'],
    ['a day and month', 'as of 31 January 2026 and January 31, 2026'],
    ['a name with digits', 'COVID-19, GPT-4 and PM2.5'],
    ['a list marker', '1. Road deaths\n## 2. Fraud'],
    ['a citation mark', 'as reported [1] and [23]'],
    ['an age group', 'women aged 15 and older, ages 18-45, age 15+'],
  ])('ignores %s', (_name, text) => {
    expect(findNumbers(text)).toEqual([])
  })

  it('keeps the exact words and position', () => {
    const text = 'It was **1,84,769** deaths.'
    const n = first(text)!
    expect(n.raw).toBe('1,84,769')
    expect(text.slice(n.start, n.end)).toBe('1,84,769')
  })
})

describe('sameNumber', () => {
  const same = (a: string, b: string) => sameNumber(first(a)!, first(b)!)

  it('accepts honest rounding', () => {
    expect(same('1.85 lakh', '1,84,769')).toBe(true)
    expect(same('4.14 million tonnes', '41,36,188 tonnes')).toBe(true)
    expect(same('8.98 crore', '89.8 million')).toBe(true)
    expect(same('4.95 hours', '4 hours 57 minutes')).toBe(true)
  })
  it('rejects different numbers', () => {
    expect(same('4.1 million', '4.2 million')).toBe(false)
    expect(same('101 million', '89.8 million')).toBe(false)
    expect(same('92 million', '170 million')).toBe(false)
  })
  it('rejects the same digits with a different meaning', () => {
    expect(same('40%', '40 people')).toBe(false)
    expect(same('₹500 crore', '$5 billion')).toBe(false)
  })
})

describe('sameNumber with decimals cut off', () => {
  const same = (a: string, b: string) => sameNumber(findNumbers(a)[0]!, findNumbers(b)[0]!)
  it('matches a long exact number', () => {
    expect(same('13,97,955 tonnes', '13,97,955.59 tonnes')).toBe(true)
    expect(same('13,97,955.59 tonnes', '13,97,955 tonnes')).toBe(true)
  })
  it.each([['37%', '37.9%'], ['5 million', '5.9 million'], ['13,97,955 tonnes', '13,97,956.59 tonnes'], ['1.85 lakh', '1,85,900']])('does not match %s and %s', (a, b) => expect(same(a, b)).toBe(false))
})

describe('"a million" in words', () => {
  const same = (a: string, b: string) => findNumbers(b).some((n) => sameNumber(findNumbers(a)[0]!, n))
  it.each([['1 million', 'A million plastic bottles are bought every minute'], ['1 billion', 'over a billion people'], ['1 crore', 'nearly a crore farmers']])('%s is in "%s"', (a, b) => expect(same(a, b)).toBe(true))
  it.each([
    ['1 million', 'half a million people'],
    ['1 million', 'a quarter of a million people'],
    ['1 million', 'a million and a half people'],
    ['1.4 million', 'a million people'],
    ['1 million', 'one in a million'],
  ])('%s is not in "%s"', (a, b) => expect(same(a, b)).toBe(false))
})

describe('years as a length of time', () => {
  it('is not the same as another count', () => {
    expect(sameNumber(findNumbers('10 years')[0]!, findNumbers('10 cigarettes')[0]!)).toBe(false)
    expect(sameNumber(findNumbers('10 years')[0]!, findNumbers('at least 10 years shorter')[0]!)).toBe(true)
  })
  it('leaves an age alone', () => expect(findNumbers('a 57-year-old man')).toEqual([]))
})

describe('a range', () => {
  it.each([
    ['₹29.6–39.5 lakh', 'money:INR', [2_960_000, 3_950_000]],
    ['2 to 3 million people', 'count', [2e6, 3e6]],
    ['20-30%', 'percent', [20, 30]],
    ['$5 – $10 billion', 'money:USD', [5e9, 1e10]],
  ])('gives both ends the same unit: %s', (text, kind, values) => {
    const found = findNumbers(text)
    expect(found.map((n) => n.value)).toEqual(values)
    expect(found.every((n) => n.kind === kind)).toBe(true)
  })
  it('keeps the unit in the text, because that text is read again on its own', () => {
    expect(findNumbers(findNumbers('costs ₹29.6–39.5 lakh now')[0]!.raw)[0]).toMatchObject({ value: 2_960_000, kind: 'money:INR' })
  })
  it('does not join numbers that are not a range', () => {
    expect(findNumbers('In 12 states, 3 million people').map((n) => n.value)).toEqual([12, 3e6])
    expect(findNumbers('from 40 to 3 million').map((n) => n.value)).toEqual([40, 3e6])
  })
})

describe('M and B', () => {
  it('mean million and billion when they are capitals', () => {
    expect(findNumbers('a record $4.99M')[0]).toMatchObject({ value: 4_990_000, kind: 'money:USD' })
    expect(findNumbers('$1.2B lost')[0]).toMatchObject({ value: 1.2e9, kind: 'money:USD' })
    expect(findNumbers('a 25M rise')[0]).toMatchObject({ value: 25e6, kind: 'count' })
  })
  it('are not read from small letters, which can mean metres', () => expect(findNumbers('a 25m pool')).toEqual([]))
})
