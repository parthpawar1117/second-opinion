import { describe, expect, it } from 'vitest'
import { readCsv, score, sheetRows, splitAnswers, writeCsv, type Checked } from '../evaluation/score'

const row = (over: Partial<Checked>): Checked => ({ question: 'q1', ai: 'A', truth: 'World Economic Forum', label: 'proved', origin: { id: 'wef', name: 'World Economic Forum' }, reason: null, ...over })

describe('score', () => {
  it('counts a proved source that matches the hand check, under any known name', () => {
    expect(score([row({}), row({ truth: 'WEF' })])).toMatchObject({ links: 2, right: 2, wrong: [], missed: 0 })
  })
  it('matches a paper by its DOI', () => {
    expect(score([row({ truth: '10.1016/S2468-2667(25)00164-1', origin: { id: 'doi:10.1016/s2468-2667(25)00164-1', name: 'Daily steps' } })]).right).toBe(1)
  })
  it('accepts any name written down for the same source', () => {
    const nss = { id: 'name:national sample survey', name: 'National Sample Survey' }
    expect(score([row({ truth: 'MoSPI = National Sample Survey', origin: nss })]).right).toBe(1)
    expect(score([row({ truth: 'MoSPI = National Sample Survey', origin: nss }), row({ ai: 'B', truth: 'National Sample Survey', origin: nss })]).wrongJoins).toHaveLength(0)
    expect(score([row({ truth: 'MoSPI = National Sample Survey' })]).wrong).toHaveLength(1)
  })
  it('counts the wrong source, and any source for a page that names none', () => {
    expect(score([row({ truth: 'Gallup' }), row({ truth: 'none' })]).wrong).toHaveLength(2)
  })
  it('counts an unproved link as missed only when the page shows a source', () => {
    const r = score([row({ label: 'likely' }), row({ label: 'unknown', truth: 'none' }), row({ label: 'unknown', truth: '?' })])
    expect(r).toMatchObject({ missed: 1, rightlyUnproved: 1, unchecked: 1, right: 0 })
  })
  it('counts a wrong join when two answers with different sources get the same one', () => {
    expect(score([row({}), row({ ai: 'B', truth: 'Gallup' })]).wrongJoins).toHaveLength(1)
    expect(score([row({}), row({ ai: 'B', truth: 'WEF' })]).wrongJoins).toHaveLength(0)
    expect(score([row({}), row({ ai: 'B', truth: 'Gallup', question: 'q2' })]).wrongJoins).toHaveLength(0)
  })
  it('refuses a row with no hand check', () => {
    expect(() => score([row({ truth: ' ' })])).toThrow(/hand check/)
  })
})

describe('the sheet for hand checking', () => {
  const text = 'ChatGPT\n1. How many tigers?\nThere are 3,167 tigers. [pib](https://pib.gov.in/a)\n2. How many cows?\n1. First, 5 million [x](https://x.example/b) [y](https://y.example/c)\n\n**Gemini**\n1. How many tigers?\n3,682 tigers.\n'
  it('splits one file into AIs and questions', () => {
    expect(splitAnswers(text).map((a) => [a.ai, a.question])).toEqual([['ChatGPT', '1'], ['ChatGPT', '2'], ['Gemini', '1']])
  })
  it('makes one row for each link, with the hand check left empty', () => {
    const rows = sheetRows(text)
    expect(rows.map((r) => [r.ai, r.question, r.picked, r.url])).toEqual([
      ['ChatGPT', '1', '3,167', 'https://pib.gov.in/a'],
      ['ChatGPT', '2', '5 million', 'https://x.example/b'],
      ['ChatGPT', '2', '5 million', 'https://y.example/c'],
    ])
    expect(rows.every((r) => r.truth === '')).toBe(true)
  })
  it('keeps commas, quotes and rupee signs in a spreadsheet file', () => {
    const rows = [{ a: '1,84,769', b: 'said "no"', c: '₹5' }]
    expect(readCsv(writeCsv(rows))).toEqual(rows)
  })
})
