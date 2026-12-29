import { describe, expect, it } from 'vitest'
import { findNumbers } from '../src/core/numbers'
import { extractHtml } from '../src/core/extract'
import { traceLink, type Opener } from '../src/core/trace'

const web = (pages: Record<string, string>): Opener => async (url) =>
  pages[url]
    ? { status: 'ok', url, finalUrl: url, page: extractHtml(pages[url], url) }
    : { status: 'blocked', url, finalUrl: url, page: null }
const claim = (s: string) => findNumbers(s)[0]!
const trace = (url: string, number: string, pages: Record<string, string>) => traceLink(url, claim(number), web(pages))

describe('traceLink', () => {
  it('proves a source credited in the same sentence', async () => {
    const r = await trace('https://news.example/a', '1.85 lakh', { 'https://news.example/a': '<p>Roads are deadly. According to the MoRTH, 1,84,769 people died in 2025.</p>' })
    expect(r).toMatchObject({ label: 'proved', origin: { id: 'morth' } })
    expect(r.steps[0]?.quote).toBe('According to the MoRTH, 1,84,769 people died in 2025.')
  })
  it("proves a publisher's own page", async () => {
    const u = 'https://www.weforum.org/x'
    expect(await trace(u, '92 million', { [u]: '<p>This is offset by the displacement of 92 million jobs.</p>' })).toMatchObject({ label: 'proved', origin: { id: 'wef' } })
  })
  it('does not credit a publisher for a number its page takes from someone else', async () => {
    const u = 'https://www.weforum.org/x'
    expect(await trace(u, '5 million', { [u]: '<p>The WHO estimates 5 million cases.</p>' })).toMatchObject({ label: 'proved', origin: { id: 'who' } })
  })
  it('follows a link in the sentence to the page behind it', async () => {
    const r = await trace('https://news.example/a', '6,789 startups', {
      'https://news.example/a': '<p>Only 6,789 startups were <a href="https://www.pib.gov.in/r?PRID=1">recorded as dissolved</a>.</p>',
      'https://www.pib.gov.in/r?PRID=1': '<p>As per the MCA, 6,789 recognised startups are closed.</p>',
    })
    expect(r).toMatchObject({ label: 'proved', origin: { id: 'mca' } })
    expect(r.steps.map((s) => s.url)).toEqual(['https://news.example/a', 'https://www.pib.gov.in/r?PRID=1'])
  })
  it('does not trust a linked page that lacks the number', async () => {
    const r = await trace('https://news.example/a', '6,789 startups', {
      'https://news.example/a': '<p>Only 6,789 startups were <a href="https://www.pib.gov.in/r">closed</a>.</p>',
      'https://www.pib.gov.in/r': '<p>As per the MCA, 12 startups are closed.</p>',
    })
    expect(r).toMatchObject({ label: 'unknown', reason: 'no-credit' })
  })
  it('understands "the report said" when the page credits only one publisher', async () => {
    const u = 'https://news.example/a'
    expect(await trace(u, '1,84,769', { [u]: "<p>The 'Road Accidents in India 2025' report was released by the MoRTH.</p><p>It claimed 1,84,769 lives, the report said.</p>" })).toMatchObject({ label: 'proved', origin: { id: 'morth' } })
  })
  it('only says likely when the credit is nearby but not tied to the number', async () => {
    const u = 'https://news.example/a'
    expect(await trace(u, '41,36,188 tonnes', { [u]: '<p>Based on information provided by the CPCB, the data is below:</p><table><tr><td>2022-23</td><td>41,36,188</td></tr></table>' })).toMatchObject({ label: 'likely', origin: { id: 'cpcb' } })
  })
  it('only says likely when one sentence credits two publishers', async () => {
    const u = 'https://news.example/a'
    expect((await trace(u, '5 million', { [u]: '<p>The WHO estimates 5 million and the World Bank reports 4 million.</p>' })).label).toBe('likely')
  })
  it('only says likely when different sentences credit different publishers', async () => {
    const u = 'https://news.example/a'
    expect(await trace(u, '5 million', { [u]: '<p>The WHO estimates 5 million.</p><p>The World Bank estimates 5 million.</p>' })).toMatchObject({ label: 'likely', reason: 'several-credits' })
  })
  it('says so when the number is not on the page', async () => {
    const u = 'https://news.example/a'
    expect(await trace(u, '92 million', { [u]: '<p>The WHO says 5 million.</p>' })).toMatchObject({ label: 'unknown', reason: 'number-missing', origin: null })
  })
  it('says so when the page is blocked', async () => {
    expect(await trace('https://closed.example/', '92 million', {})).toMatchObject({ label: 'unknown', reason: 'not-opened', status: 'blocked' })
  })
  it('stops when pages link to each other in a circle', async () => {
    const a = 'https://a.example/', b = 'https://b.example/'
    const r = await trace(a, '92 million', { [a]: `<p>It is <a href="${b}">92 million</a>.</p>`, [b]: `<p>It is <a href="${a}">92 million</a>.</p>` })
    expect(r.label).toBe('unknown')
  })
})
