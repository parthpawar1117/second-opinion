import { describe, expect, it } from 'vitest'
import { judge, type AiResult, otherNumbers } from '../src/core/verdict'
import type { Trace } from '../src/core/trace'

const t = (url: string, id: string | null, label: Trace['label'] = id ? 'proved' : 'unknown'): Trace => ({
  url, label, status: 'ok', reason: id ? null : 'no-credit', origin: id ? { id, name: id.toUpperCase() } : null, steps: [],
})
const ai = (name: string, ...traces: Trace[]): AiResult => ({ name, traces })

describe('judge', () => {
  it('says one source when every AI is proved to rest on it', () => {
    const v = judge([ai('ChatGPT', t('https://weforum.org/a', 'wef')), ai('Gemini', t('https://jobs.example/a', 'wef')), ai('Perplexity', t('https://www.weforum.org/b', 'wef'))])
    expect(v).toMatchObject({ kind: 'one-source', ais: 3, websites: 2, sources: [{ id: 'wef', ais: ['ChatGPT', 'Gemini', 'Perplexity'] }] })
  })
  it('never joins on a likely link', () => {
    expect(judge([ai('A', t('https://a.x/', 'wef')), ai('B', t('https://b.x/', 'wef', 'likely'))]).kind).toBe('not-enough')
  })
  it('says different sources when nothing is shared', () => {
    expect(judge([ai('A', t('https://a.x/', 'wef')), ai('B', t('https://b.x/', 'who'))]).kind).toBe('different')
  })
  it('says some share when two of three do', () => {
    expect(judge([ai('A', t('https://a.x/', 'wef')), ai('B', t('https://b.x/', 'wef')), ai('C', t('https://c.x/', null))]).kind).toBe('some-share')
  })
  it('does not say one source when an AI has a second proved source', () => {
    expect(judge([ai('A', t('https://a.x/', 'wef'), t('https://d.x/', 'who')), ai('B', t('https://b.x/', 'wef'))]).kind).toBe('some-share')
  })
  it('says not enough when an AI gave no usable link', () => {
    expect(judge([ai('A', t('https://a.x/', 'wef')), ai('B')]).kind).toBe('not-enough')
  })
})

describe('otherNumbers', () => {
  const missing = (reason: Trace['reason']): Trace => ({ ...t('https://a.example/', null), reason })
  it('names an AI only when none of its links back it up', () => {
    expect(
      otherNumbers([
        { name: 'A', traces: [missing('other-number'), missing('other-number')] },
        { name: 'B', traces: [missing('other-number'), missing('not-opened')] },
        { name: 'C', traces: [missing('number-missing')] },
        { name: 'D', traces: [] },
      ]),
    ).toEqual(['A'])
  })
})
