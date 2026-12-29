import { describe, expect, it } from 'vitest'
import { creditsIn } from '../src/core/credit'
import { extractHtml } from '../src/core/extract'
import { findNumbers } from '../src/core/numbers'
import { traceLink, type Opener } from '../src/core/trace'

const web = (pages: Record<string, string>): Opener => async (url) =>
  pages[url] ? { status: 'ok', url, finalUrl: url, page: extractHtml(pages[url], url) } : { status: 'blocked', url, finalUrl: url, page: null }
const trace = (url: string, number: string, html: string, about?: string) => traceLink(url, { ...findNumbers(number)[0]!, about }, web({ [url]: html }))
const u = 'https://www.zentrix.com/news'

describe("a site's own report", () => {
  it.each([
    ['names itself and its report', 'The 2026 Zentrix Phone Habits Report finds that 48% of adults sleep near a phone.'],
    ['uses a possessive', 'Zentrix’s newly released 2026 Cost of a Phone Report found that 48% of adults sleep near one.'],
    ['says what it has recorded', 'Nearly half (48%) of adults sleep near a phone, the highest level Zentrix has reported since 2013.'],
    ['names its report in the next line', 'In 2026, 48% of adults slept near a phone.</p><p>Source: Zentrix Phone Habits Report 2026.'],
  ])('is the source when the page %s', async (_, text) => {
    expect(await trace(u, '48%', `<p>${text}</p>`)).toMatchObject({ label: 'proved', origin: { name: 'Zentrix' } })
  })
  it('works for a name of several words', async () => {
    expect(await trace('https://sleepindata.org/a', '48%', '<p>The Sleep in Data Survey found that 48% of adults sleep near a phone.</p>')).toMatchObject({ label: 'proved', origin: { name: 'Sleep in Data' } })
  })
  it('gets the usual id when the publisher is known', async () => {
    expect(await trace('https://blog.imperva.com/a', '48%', '<p>The 2024 Imperva Bad Bot Report says 48% of traffic is automated.</p>')).toMatchObject({ label: 'proved', origin: { id: 'imperva' } })
  })
  it.each([
    ['passes on another report', 'Zentrix cited the WHO Global Status Report, which says 48% of adults sleep near a phone.'],
    ['names a known publisher too', 'The Zentrix Phone Report quotes the WHO: 48% of adults sleep near a phone.'],
    ['only writes about it', 'A Zentrix report on phones came out today. In it, 48% of adults sleep near one.'],
    ['credits someone else elsewhere', 'In 2026, 48% of adults slept near a phone.</p><p>Zentrix Phone Report.</p><p>According to the ILO, work is changing.'],
  ])('is not the source when the page %s', async (_, text) => {
    const r = await trace(u, '48%', `<p>${text}</p>`)
    expect(r.label === 'proved' && r.origin?.name === 'Zentrix').toBe(false)
  })
  it('never counts sites that gather figures from others', async () => {
    expect((await trace('https://datareportal.com/a', '48%', '<p>The DataReportal Digital 2026 Report shows 48% of adults sleep near a phone.</p>')).label).not.toBe('proved')
  })
})

describe("a site's own sum", () => {
  const page = (text: string) => `<title>How we sleep | Sleep in Data</title><p>${text}</p>`
  const site = 'https://sleepindata.org/b'
  it('is the source when the writer says they worked it out', async () => {
    expect(await trace(site, '2.5%', page('I’ve calculated the share using public records. In 2019, naps were 2.5% of all sleep.'))).toMatchObject({ label: 'proved', origin: { name: 'Sleep in Data' } })
    expect(await trace(site, '2.5%', page('By our own estimates, naps are 2.5% of all sleep.'))).toMatchObject({ label: 'proved' })
  })
  it('may be described in the paragraph just above', async () => {
    const text = 'I’ve calculated the share using public records.</p><p>You can see it below. In 2019, naps were 2.5% of all sleep.'
    expect(await trace(site, '2.5%', page(text))).toMatchObject({ label: 'proved', origin: { name: 'Sleep in Data' } })
  })
  it('is not the source when someone else is quoted', async () => {
    expect((await trace(site, '2.5%', page('“We calculated that naps are 2.5% of all sleep,” said Dr Rao.'))).label).not.toBe('proved')
  })
})

it('does not count a number that a speaker mentions in a speech', async () => {
  const html = '<p>Dear colleagues, it is my pleasure to be here with you today.</p><p>India has high informality, with nearly 90% of workers being informal.</p>'
  expect(await trace('https://www.ilo.org/x', '90%', html)).toMatchObject({ label: 'likely', reason: 'speech', origin: { id: 'ilo' } })
})

it('does not cut a report title short and call it an organisation', () => {
  expect(creditsIn('Costs fell, the 2025 Cost of a Data Leak Report found.')).toEqual([])
})

describe('rounding', () => {
  const filler = `<p>${'The red list of threatened species and extinction grows. '.repeat(40)}</p>`
  it('is not called a different number', async () => {
    const html = `${filler}<p>The list counts more than 47,000 species threatened with extinction.</p>`
    expect((await trace('https://wild.example/a', '47,187', html, '47,187 species are threatened with extinction on the red list.')).reason).not.toBe('other-number')
  })
})

describe('money written without its sign', () => {
  it('is matched when the currency is right beside it', async () => {
    const html = '<p>According to the World Bank:</p><h2>4.99M</h2><p>The average cost of a breach, in USD.</p>'
    expect((await trace('https://x.example/a', '$4.99 million', html)).reason).not.toBe('number-missing')
    expect((await trace('https://x.example/a', '₹20,702', '<p>Monthly earnings, ₹ Nominal value: Regular 16,626 23,974 20,702</p>')).reason).not.toBe('number-missing')
  })
  it('is not matched when no currency is near', async () => {
    expect((await trace('https://x.example/a', '$4.99 million', '<h2>4.99M</h2><p>People visited the site.</p>')).reason).toBe('number-missing')
  })
})
