import { describe, expect, it } from 'vitest'
import { summarise } from '../src/core/summary'
import type { Verdict } from '../src/core/verdict'

const v = (over: Partial<Verdict>): Verdict => ({ kind: 'one-source', ais: 3, websites: 2, sources: [{ id: 'wef', name: 'World Economic Forum', ais: ['ChatGPT', 'Gemini', 'Perplexity'] }], ...over })

describe('summarise', () => {
  it('gives the main result in one line', () => {
    const s = summarise(v({}), true)
    expect(s.headline).toBe('3 AIs. 2 websites. 1 source.')
    expect(s.detail).toContain('World Economic Forum')
    expect(s.detail).toContain('does not mean the number is wrong')
  })
  it('introduces a paper as a paper', () => {
    const s = summarise(v({ sources: [{ id: 'doi:10.1/x', name: 'Daily steps', ais: ['A', 'B', 'C'] }] }), true)
    expect(s.detail).toContain('leads back to one research paper, “Daily steps”.')
  })
  it('uses the singular for one website', () => expect(summarise(v({ websites: 1 }), true).headline).toBe('3 AIs. 1 website. 1 source.'))
  it('points out when the numbers differ', () => expect(summarise(v({}), false).detail).toContain('numbers are not the same'))
  it('counts who shares', () => {
    const s = summarise(v({ kind: 'some-share', sources: [{ id: 'wef', name: 'WEF', ais: ['ChatGPT', 'Gemini'] }] }), true)
    expect(s.headline).toBe('2 of 3 AIs share one source.')
  })
  it('does not oversell different sources', () => {
    const s = summarise(v({ kind: 'different', ais: 2, sources: [{ id: 'a', name: 'A', ais: ['x'] }, { id: 'b', name: 'B', ais: ['y'] }] }), true)
    expect(s.headline).toBe('2 AIs. 2 different sources.')
  })
  it('admits when it cannot tell', () => {
    const s = summarise(v({ kind: 'not-enough', sources: [{ id: 'wef', name: 'WEF', ais: ['ChatGPT'] }] }), true)
    expect(s.headline).toBe('We can’t tell yet.')
    expect(s.detail).toContain('1 of 3')
  })
})
