import { describe, expect, it } from 'vitest'
import { check, readRequest } from '../src/core/check'
import type { Opener } from '../src/core/trace'

const good = { url: 'https://news.example/a', number: '92 million', about: '92 million jobs displaced by 2030' }
const blocked: Opener = async (url) => ({ status: 'blocked', url, finalUrl: url, page: null })

describe('readRequest', () => {
  it('accepts a normal request', () => expect(readRequest(good)).toMatchObject({ url: good.url, claim: { value: 92_000_000, kind: 'count' } }))
  it.each([
    ['nothing', null], ['a list', []], ['no link', { ...good, url: '' }], ['a script link', { ...good, url: 'javascript:x' }],
    ['no number', { ...good, number: 'many' }], ['a very long link', { ...good, url: 'https://a.org/' + 'x'.repeat(3000) }],
    ['wrong types', { url: 5, number: {}, about: [] }],
  ])('refuses %s', (_n, body) => expect(readRequest(body)).toBeNull())
  it('cuts long text instead of failing', () => {
    expect(readRequest({ ...good, about: 'jobs '.repeat(5000) })!.claim.about!.length).toBeLessThanOrEqual(2000)
    expect(readRequest({ ...good, pageText: 'x'.repeat(300_000) })!.pageText!.length).toBeLessThanOrEqual(200_000)
  })
})

describe('check', () => {
  it('reports a blocked page honestly', async () => {
    expect(await check(readRequest(good)!, blocked)).toMatchObject({ label: 'unknown', reason: 'not-opened', status: 'blocked' })
  })
  it('uses text the person pasted from a blocked page, and says so', async () => {
    const r = await check(readRequest({ ...good, pageText: 'Jobs outlook\n\nThe WEF projects 92 million jobs displaced by 2030.' })!, blocked)
    expect(r).toMatchObject({ label: 'proved', origin: { id: 'wef' }, pasted: true })
  })
})
