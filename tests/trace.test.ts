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
  it("does not credit a publisher's own page when a footnote on the number may name someone else", async () => {
    const u = 'https://www.gold.org/x'
    const page = '<p>Households hold up to 25,000 tonnes.<a href="#footnote-3">3</a> It is no surprise.</p><p>3Metals Focus</p>'
    expect(await trace(u, '25,000 tonnes', { [u]: page })).toMatchObject({ label: 'likely', reason: 'footnote' })
  })
  describe("someone else's work on a publisher's own page", () => {
    const u = 'https://www.who.int/x'
    it.each([
      ['a study', 'The authors estimated that India had 58,000 snakebite deaths a year.', '58,000'],
      ['a named study', 'A nationally representative study (Million Death Study) noted 45,900 snakebite deaths a year.', '45,900'],
      ['a group of experts', 'The Working Group of Experts found that each portion raises the risk by 18%.', '18%'],
      ['a footnote mark at the end', 'Of the 220 million people in India with hypertension, only 12% have it under control2.', '220 million'],
    ])('is not credited to the site: %s', async (_, text, number) => {
      expect((await trace(u, number, { [u]: `<p>${text}</p>` })).label).not.toBe('proved')
    })
    it('still credits the site for its own numbers', async () => {
      expect(await trace(u, '220 million', { [u]: '<p>Of the estimated 220 million people in India living with hypertension, only 12% have it under control.</p>' })).toMatchObject({ label: 'proved', origin: { id: 'who' } })
    })
  })
  describe('a page about one published report', () => {
    const u = 'https://news.example/x'
    const jobs = '<p>Its president said the total is set to reach 5.95 million this year.</p>'
    it('trusts a headline that names the source after a colon', async () => {
      const page = `<title>Tech revenue to grow 6%: Nasscom, ETTech</title><p>Revenue will grow, Nasscom said.</p>${jobs}`
      expect(await trace(u, '5.95 million', { [u]: page })).toMatchObject({ label: 'proved', origin: { id: 'nasscom' } })
    })
    it('does not trust it when the page also credits someone else', async () => {
      const page = `<title>Tech revenue to grow 6%: Nasscom</title><p>Revenue will grow, Nasscom said.</p><p>According to IDC, sales fell.</p>${jobs}`
      expect((await trace(u, '5.95 million', { [u]: page })).label).not.toBe('proved')
    })
    it('does not trust a headline that only mentions a publisher', async () => {
      expect((await trace(u, '5.95 million', { [u]: `<title>Nasscom event draws a crowd</title>${jobs}` })).label).not.toBe('proved')
    })
    it('trusts a heading that is the name of the report', async () => {
      const page = '<h1>NSS REPORT NO. 587: Situation of Farm Households</h1><p>Main findings are below.</p><table><tr><td>indebted households</td><td>50.2%</td></tr></table>'
      expect(await trace(u, '50.2%', { [u]: page })).toMatchObject({ label: 'proved', origin: { id: 'mospi' } })
    })
    it('does not trust a heading that is news about a publisher', async () => {
      expect((await trace(u, '50.2%', { [u]: '<h1>NITI Aayog hosts a meeting</h1><p>About 50.2% of homes are in debt.</p>' })).label).not.toBe('proved')
    })
  })
  describe('a survey described earlier in the same paragraph', () => {
    const u = 'https://news.example/x'
    const survey = 'The National Sample Survey (NSS) on health was conducted from January to December 2025.'
    it('is the source of the numbers that follow', async () => {
      expect(await trace(u, '47.4%', { [u]: `<p>${survey} In 2018, few were covered. By 2025, coverage rose to 47.4% in villages.</p>` })).toMatchObject({ label: 'proved', origin: { id: 'mospi' } })
    })
    it('is not proof when the paragraph names another publisher', async () => {
      expect((await trace(u, '47.4%', { [u]: `<p>${survey} NITI Aayog has a plan. By 2025, coverage rose to 47.4% in villages.</p>` })).label).not.toBe('proved')
    })
  })
  it('keeps a rounded match that names the only source', async () => {
    const u = 'https://news.example/x'
    const page = '<p>About 1.85 lakh people died.</p><p>According to the MoRTH, 1,84,769 people died in 2025.</p>'
    expect(await trace(u, '1.85 lakh', { [u]: page })).toMatchObject({ label: 'proved', origin: { id: 'morth' } })
  })
  it('ignores a rounded match when the page has the exact number', async () => {
    const u = 'https://news.example/x'
    const page = '<p>As per the Census of India, cities hold 37.9% of people.</p><p>According to the National Institute of Urban Affairs, the loss was 38% in 2019.</p>'
    expect(await trace(u, '38%', { [u]: page })).toMatchObject({ label: 'proved', origin: { id: 'niua' } })
  })
  it('finds the paper a publisher links to when its page reports a study by others', async () => {
    const [u, doi] = ['https://www.who.int/x', 'https://doi.org/10.7554/eLife.54076']
    const open: Opener = async (url) => ({
      status: 'ok', url, finalUrl: url,
      page: extractHtml(url === u ? `<p>The authors estimated 58,000 deaths a year.</p><p><a href="${doi}">Read it</a></p>` : '<p>We estimate 58,000 deaths a year.</p>', url),
      ...(url === u ? {} : { paper: { id: 'doi:10.7554/elife.54076', name: 'Trends in snakebite deaths' } }),
    })
    expect(await traceLink(u, claim('58,000'), open)).toMatchObject({ label: 'proved', origin: { id: 'doi:10.7554/elife.54076' } })
  })
  describe('a citation in brackets', () => {
    const u = 'https://niua.example/x'
    it('names the source of the number before it', async () => {
      expect(await trace(u, '38%', { [u]: '<p>In India, the average loss is around 38% and is above the global average (Varatharajan, 2020).</p>' })).toMatchObject({ label: 'proved', origin: { name: 'Varatharajan, 2020' } })
    })
    it('uses the known name of a publisher', async () => {
      expect(await trace(u, '50.2%', { [u]: '<p>About 50.2% of agricultural households were indebted (NSO, 2021).</p>' })).toMatchObject({ label: 'proved', origin: { id: 'mospi' } })
    })
    it('is not proof when the sentence has two', async () => {
      expect((await trace(u, '38%', { [u]: '<p>The loss is 38% (Varatharajan, 2020) or lower (Rao et al., 2019).</p>' })).label).not.toBe('proved')
    })
  })
  it('sees a footnote mark that touches the number', async () => {
    const u = 'https://www.gold.org/x'
    const page = '<p>An estimated tonnage of gold of up to 25,000.<a href="#footnote-3">3</a> It is no surprise.</p>'
    expect((await trace(u, '25,000 tonnes', { [u]: page })).label).not.toBe('proved')
  })
  describe('a table', () => {
    const u = 'https://www.pib.gov.in/x'
    const table = '<table><tr><td>Year</td><td>Plastic waste (TPA)</td></tr><tr><td>2019-20</td><td>3,469,780</td></tr><tr><td>2020-21</td><td>4,126,997</td></tr></table>'
    it('takes its source from the sentence that introduces it', async () => {
      const r = await trace(u, '4.1 million tonnes', { [u]: `<p>As per the annual report of the CPCB, the plastic waste generated is given below:</p>${table}` })
      expect(r).toMatchObject({ label: 'proved', origin: { id: 'cpcb' } })
      expect(r.steps[0]?.quote).toContain('given below:')
      expect(r.steps[0]?.quote).toContain('4,126,997')
    })
    it('is not proved when that sentence names nobody, or two publishers', async () => {
      expect((await trace(u, '4.1 million tonnes', { [u]: `<p>As per the CPCB, waste is rising.</p><p>The figures are given below:</p>${table}` })).label).not.toBe('proved')
      expect((await trace(u, '4.1 million tonnes', { [u]: `<p>According to the CPCB and the World Bank, waste is given below:</p>${table}` })).label).not.toBe('proved')
    })
    it('is not proved when other text sits between', async () => {
      expect((await trace(u, '4.1 million tonnes', { [u]: `<p>As per the CPCB, the rules are given below:</p><p>Bags are banned.</p>${table}` })).label).not.toBe('proved')
    })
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
    expect(await trace(u, '41,36,188 tonnes', { [u]: '<p>Rules changed, based on information provided by the CPCB.</p><p>The data is below:</p><table><tr><td>2022-23</td><td>41,36,188</td></tr></table>' })).toMatchObject({ label: 'likely', origin: { id: 'cpcb' } })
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
  it('does not use a credit that is far away in run-on text', async () => {
    const u = 'https://news.example/a'
    const r = await trace(u, '92 million', { [u]: `<p>The WHO estimates 5 million cases ${'and so on '.repeat(60)} with 92 million jobs.</p>` })
    expect(r.label).not.toBe('proved')
  })
  it('starts a new sentence after a footnote number', async () => {
    const u = 'https://news.example/a'
    const r = await trace(u, '92 million', { [u]: '<p>The WHO estimates 5 million cases.2 Some 92 million jobs may go.</p>' })
    expect(r.label).not.toBe('proved')
  })
  it('does not match the same digits about another subject', async () => {
    const u = 'https://news.example/a'
    const about = 'About 40% of Indian women are in the workforce.'
    const open = web({ [u]: '<p>The WHO estimates that 40% of cancers are preventable.</p>' })
    expect(await traceLink(u, { ...claim('40%'), about }, open)).toMatchObject({ label: 'unknown', reason: 'number-missing' })
  })
  it('accepts the same subject in other words', async () => {
    const u = 'https://news.example/a'
    const about = '92 million jobs are projected to be displaced globally by 2030'
    const open = web({ [u]: '<p>The WEF expects the displacement of 92 million current jobs, its report said.</p>' })
    expect((await traceLink(u, { ...claim('92 million'), about }, open)).label).toBe('proved')
  })
  it('uses the page topic when the sentence itself is short', async () => {
    const u = 'https://openai.com/water'
    const about = 'Water used by one ChatGPT question is 0.002 mL per query at the data center'
    const open = web({ [u]: '<title>How much water does AI use?</title><p>We measured each ChatGPT query.</p><p>Every data center was included.</p><p>a</p><p>b</p><p>c</p><p>Median: 0.002 milliliters, a tiny drop.</p>' })
    expect(await traceLink(u, { ...claim('0.002 mL'), about }, open)).toMatchObject({ label: 'proved', origin: { id: 'openai' } })
  })
  it('accepts a long exact number without checking the subject', async () => {
    const u = 'https://news.example/a'
    const open = web({ [u]: '<p>As per the CPCB, the totals are 13,97,955.59 and more.</p>' })
    expect((await traceLink(u, { ...claim('13,97,955.59 tonnes'), about: 'electronic waste generated' }, open)).label).toBe('proved')
  })
  it('names the paper when its abstract reports the number', async () => {
    const u = 'https://pubmed.example/1'
    const paper = { id: 'doi:10.1/x', name: 'Coffee and diabetes' }
    const open: Opener = async () => ({ status: 'ok', url: u, finalUrl: u, paper, page: { title: '', siteName: '', blocks: [{ text: 'BACKGROUND: Diabetes affects 5 million people.', links: [] }, { text: 'RESULTS: Risk fell by 6% per cup.', links: [] }] } })
    expect(await traceLink(u, claim('6%'), open)).toMatchObject({ label: 'proved', origin: paper })
    expect(await traceLink(u, claim('5 million'), open)).toMatchObject({ label: 'likely', reason: 'background' })
  })
  describe('a paper named elsewhere on the page', () => {
    const news = 'https://news.example/a'
    const paperUrl = 'https://doi.org/10.1234/steps'
    const paper = { id: 'doi:10.1234/steps', name: 'Daily steps' }
    const withPaper = (abstract: string, html: string): Opener => async (url) =>
      url === paperUrl
        ? { status: 'ok', url, finalUrl: url, paper, page: { title: 'Daily steps', siteName: '', blocks: [{ text: abstract, links: [] }] } }
        : { status: 'ok', url, finalUrl: url, page: extractHtml(html, url) }
    const html = `<p>Walking cuts death risk by 47%.</p><p>More text here.</p><p>Journal reference: <a href="${paperUrl}">10.1234/steps</a></p>`

    it('is proved when the paper itself reports the number', async () => {
      const r = await traceLink(news, claim('47%'), withPaper('RESULTS: 47% lower risk of death.', html))
      expect(r).toMatchObject({ label: 'proved', origin: paper })
      expect(r.steps).toHaveLength(2)
    })
    it('is not proved when the paper does not report it', async () => {
      expect((await traceLink(news, claim('47%'), withPaper('RESULTS: 12% lower risk.', html))).label).not.toBe('proved')
    })
    it('is not proved when the paper only repeats it as background', async () => {
      expect((await traceLink(news, claim('47%'), withPaper('BACKGROUND: 47% was found before.', html))).label).not.toBe('proved')
    })
  })
  it('stops when pages link to each other in a circle', async () => {
    const a = 'https://a.example/', b = 'https://b.example/'
    const r = await trace(a, '92 million', { [a]: `<p>It is <a href="${b}">92 million</a>.</p>`, [b]: `<p>It is <a href="${a}">92 million</a>.</p>` })
    expect(r.label).toBe('unknown')
  })
})

describe('a name that is only nearby', () => {
  const u = 'https://forum.example/a'
  const paper = 'https://paper.example/b'
  const page = `<p>In an <a href="${paper}">article published in The Guardian</a>, writers said 92 million bottles are bought.</p><p>A report by the Ellen MacArthur Foundation concluded that plastic will outweigh fish.</p>`
  it('is not suggested when the sentence links to the article it took the number from', async () => {
    const r = await trace(u, '92 million', { [u]: page, [paper]: '<p>Some 92 million bottles are bought.</p>' })
    expect(r).toMatchObject({ label: 'unknown', reason: 'no-credit', origin: null })
    expect(r.steps.map((s) => s.url)).toEqual([u, paper])
  })
  it('gives way to the name near the number in that article', async () => {
    const r = await trace(u, '92 million', { [u]: page, [paper]: '<p>Some 92 million bottles are bought.</p><p>Sales will rise, according to Euromonitor International data.</p>' })
    expect(r).toMatchObject({ label: 'likely', reason: 'credit-nearby', origin: { name: 'Euromonitor International' } })
  })
  it('is still suggested when the link does not hold the number', async () => {
    expect(await trace(u, '92 million', { [u]: page, [paper]: '<p>Nothing here.</p>' })).toMatchObject({ label: 'likely', reason: 'credit-nearby' })
  })
})

describe('a page that gives a different number', () => {
  const u = 'https://www.weforum.org/x'
  const filler = `<p>${'The report looks at the labour market and at skills. '.repeat(40)}</p>`
  const about = 'How many jobs will AI replace? AI could displace 300 million jobs worldwide.'
  const ask = (html: string, number = '300 million', words = about) => traceLink(u, { ...claim(number), about: words }, web({ [u]: html }))
  const other = '<p>This is offset by the displacement of 92 million current jobs.</p>'
  it('says so and shows what the page says instead', async () => {
    const r = await ask(filler + other)
    expect(r).toMatchObject({ label: 'unknown', reason: 'other-number', origin: null })
    expect(r.steps).toEqual([{ url: u, quote: 'This is offset by the displacement of 92 million current jobs.' }])
  })
  it('compares what is counted, not the verb', async () => {
    const r = await ask(filler + other, '300 million', 'How many jobs will AI replace? AI could replace the equivalent of 300 million full-time jobs.')
    expect(r.reason).toBe('other-number')
  })
  it('shows the two nearest numbers, because the nearest may be about the opposite', async () => {
    const r = await ask(`${filler}<p>New jobs will amount to 170 million jobs. Some 92 million jobs will go.</p><p>In all, 78 million jobs are added.</p><p>Again, 170 million jobs.</p>`)
    expect(r.steps.map((s) => s.quote)).toEqual(['New jobs will amount to 170 million jobs.', 'Some 92 million jobs will go.'])
  })
  it('works for money', async () => {
    const r = await ask(`${filler}<p>Traders expect Diwali sales of ₹6.50 lakh crore this season.</p>`, '₹7.5 lakh crore', 'Diwali sales reached ₹7.5 lakh crore this season.')
    expect(r.steps[0]?.quote).toContain('6.50 lakh crore')
  })
  it.each([
    ['the page counts something else in a sentence on the subject', `${filler}<p>This list of future jobs, displacement and AI covers 26 studies worldwide.</p>`, '300 million'],
    ['only a place word follows both numbers', `${filler}<p>The role of AI jobs: it employs 200 million workers worldwide.</p>`, '300 million'],
    ['the other number is on a wholly different scale', `${filler}<p>The displacement hit 156 jobs worldwide.</p>`, '300 million'],
    ['the page is too short to be the whole text', other, '300 million'],
    ['the document is very long', filler.repeat(40) + other, '300 million'],
    ['the page has no number about the same thing', `${filler}<p>Some 92 million tourists came.</p>`, '300 million'],
    ['the only other number is of another kind', `${filler}<p>The displacement of 9% of jobs.</p>`, '300 million'],
    ['the digits are there in another form', `${filler}${other}<p>Total: 2 24 95.10 lakh</p>`, '22,495 crore'],
    ['a table may leave out the unit', `${filler}${other}<table><tr><td>Jobs</td><td>300</td></tr></table>`, '300 million'],
    ['a percent is written as a ratio', `${filler}<p>The displacement of 28% of jobs, or a ratio of 1.16.</p>`, '16%'],
    ['a percent is written in words', `${filler}<p>The displacement of 28% of jobs, and one in five in cities.</p>`, '20%'],
  ])('stays careful when %s', async (_, html, number) => {
    expect((await ask(html, number)).reason).toBe('number-missing')
  })
  it('stays careful with a paper, because only its summary is read', async () => {
    const open: Opener = async (url) => ({ status: 'ok', url, finalUrl: url, page: extractHtml(filler + other, url), paper: { id: 'doi:10.1/x', name: 'X' } })
    expect((await traceLink(u, { ...claim('300 million'), about }, open)).reason).toBe('number-missing')
  })
})
