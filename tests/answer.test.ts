import { describe, expect, it } from 'vitest'
import { cleanUrl, readAnswer } from '../src/core/answer'
import { diabetes, jobs, water } from './fixtures/answers'

describe('readAnswer on real answers', () => {
  it.each(Object.entries(jobs))('finds 92 million in the %s jobs answer', (_ai, text) => {
    expect(readAnswer(text).main?.value).toBe(92_000_000)
  })

  it('finds the first water figure', () => {
    expect(readAnswer(water.perplexity).main?.value).toBe(0.002)
  })

  it('does not choose a number that was already in the question', () => {
    const text = 'Walking 7,000 steps: 47% lower risk of death.'
    expect(readAnswer(text, 'How much does walking 7,000 steps a day lower the risk of death?').main?.raw).toBe('47%')
    expect(readAnswer(text).main?.raw).toBe('7,000')
  })
  it('reads the question when the AI repeats it above its answer', () => {
    expect(readAnswer('6. How much does walking 7,000 steps a day help?\n7,000 daily steps gave a 47% lower risk.').main?.raw).toBe('47%')
  })
  it('still offers the question number in the list', () => {
    expect(readAnswer('7,000 steps, 47% lower', 'Do 7,000 steps help?').numbers).toHaveLength(2)
  })
  it('lists a repeated link once', () => {
    expect(readAnswer(water.perplexity).links).toHaveLength(1)
  })

  it('keeps brackets that belong to a link', () => {
    expect(readAnswer(diabetes.perplexity).links[0]?.url).toBe(
      'https://www.thelancet.com/journals/landia/article/PIIS2213-8587(23)00119-5/fulltext',
    )
  })

  it('gives the sentence around each number', () => {
    const { numbers } = readAnswer(jobs.perplexity)
    expect(numbers.find((n) => n.value === 170_000_000)?.sentence).toMatch(/^It also projects 170 million/)
  })

  it('never reads a number from inside a link address', () => {
    expect(readAnswer('See https://example.org/report/45000/view').numbers).toEqual([])
  })

  it('reads plain links and drops the full stop after them', () => {
    expect(readAnswer('Source: https://example.org/a.').links[0]?.url).toBe('https://example.org/a')
  })

  it('copes with an empty answer', () => {
    expect(readAnswer('  ')).toEqual({ main: null, numbers: [], links: [] })
  })
})

describe('cleanUrl', () => {
  it('removes tracking but keeps real parameters', () => {
    expect(cleanUrl('https://pib.gov.in/P.aspx?PRID=22\\&utm_source=chatgpt.com')).toBe('https://pib.gov.in/P.aspx?PRID=22')
  })
  it('removes a stray space at the end', () => {
    expect(cleanUrl('https://a.org/x%20')).toBe('https://a.org/x')
  })
  it('removes page anchors', () => {
    expect(cleanUrl('https://a.org/x.pdf#page=6')).toBe('https://a.org/x.pdf')
  })
  it.each(['javascript:alert(1)', 'file:///etc/passwd', 'not a link'])('refuses %s', (u) => {
    expect(cleanUrl(u)).toBeNull()
  })
})
