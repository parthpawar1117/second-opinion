import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRecord, openPaper, paperId } from '../src/core/papers'

describe('paperId', () => {
  it.each([
    ['https://pubmed.ncbi.nlm.nih.gov/29590460/', { type: 'pmid', id: '29590460' }],
    ['https://www.ncbi.nlm.nih.gov/entrez/query.fcgi?cmd=Retrieve&db=PubMed&list_uids=29590460', { type: 'pmid', id: '29590460' }],
    ['https://ncbi.nlm.nih.gov/pubmed/24459154', { type: 'pmid', id: '24459154' }],
    ['https://pmc.ncbi.nlm.nih.gov/articles/PMC8192251/', { type: 'pmc', id: '8192251' }],
    ['https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8192251/', { type: 'pmc', id: '8192251' }],
    ['https://journals.sagepub.com/doi/full/10.1177/00197939261456260', { type: 'doi', id: '10.1177/00197939261456260' }],
    ['https://link.springer.com/content/pdf/10.1007/s11573-026-01270-1.pdf', { type: 'doi', id: '10.1007/s11573-026-01270-1' }],
    ['https://elifesciences.org/articles/54076', { type: 'doi', id: '10.7554/elife.54076' }],
    ['https://www.nature.com/articles/s41586-024-07500-2', { type: 'doi', id: '10.1038/s41586-024-07500-2' }],
    ['https://www.thelancet.com/journals/landia/article/PIIS2213-8587(23)00119-5/fulltext', { type: 'doi', id: '10.1016/s2213-8587(23)00119-5' }],
    ['https://www.thelancet.com/pdfs/journals/lanplh/PIIS2542-5196(20)30298-9.pdf', { type: 'doi', id: '10.1016/s2542-5196(20)30298-9' }],
    ['https://www.sciencedirect.com/science/article/PIIS2213858723001195', { type: 'pii', id: 'S2213858723001195' }],
  ])('reads %s', (url, expected) => expect(paperId(url)).toEqual(expected))
  it('ignores ordinary pages', () => expect(paperId('https://www.who.int/news/2026')).toBeNull())
})

const pubmed = `<PubmedArticle><ArticleTitle>Coffee &amp; diabetes.</ArticleTitle><Abstract><AbstractText Label="CONTEXT">Common.</AbstractText><AbstractText Label="RESULTS">Risk fell by <b>6%</b>.</AbstractText></Abstract>
<ReferenceList><ArticleId IdType="doi">10.9/other</ArticleId></ReferenceList><PubmedData><ArticleIdList><ArticleId IdType="pubmed">29590460</ArticleId><ArticleId IdType="doi">10.1093/NUTRIT/nuy014</ArticleId></ArticleIdList><ReferenceList><Reference><ArticleIdList><ArticleId IdType="doi">10.9/zzz</ArticleId></ArticleIdList></Reference></ReferenceList></PubmedData></PubmedArticle>`

describe('openPaper', () => {
  it('reads a PubMed record', async () => {
    const r = await openPaper('https://pubmed.ncbi.nlm.nih.gov/29590460/', async () => pubmed)
    expect(r?.paper).toEqual({ id: 'doi:10.1093/nutrit/nuy014', name: 'Coffee & diabetes' })
    expect(r?.page?.blocks.map((b) => b.text)).toEqual(['CONTEXT: Common.', 'RESULTS: Risk fell by 6%.'])
  })
  it('splits an abstract that keeps its headings inside one paragraph', async () => {
    const xml = '<ArticleTitle>T</ArticleTitle><AbstractText><b>Background</b>: Old news. <b>Results</b>: Gain of 1.43 kg.</AbstractText>'
    const r = await openPaper('https://pubmed.ncbi.nlm.nih.gov/1/', async () => xml)
    expect(r?.page?.blocks.map((b) => b.text)).toEqual(['Background: Old news.', 'Results: Gain of 1.43 kg.'])
  })
  it('gives the same paper the same id from its DOI page', async () => {
    const crossref = JSON.stringify({ message: { DOI: '10.1093/nutrit/nuy014', title: ['Coffee & diabetes'], abstract: '<jats:p>Risk fell by 6%.</jats:p>' } })
    const r = await openPaper('https://academic.oup.com/x/doi/10.1093/nutrit/nuy014', async () => crossref)
    expect(r?.paper?.id).toBe('doi:10.1093/nutrit/nuy014')
  })
  it('gives up quietly when the record service is down', async () => {
    expect(await openPaper('https://pubmed.ncbi.nlm.nih.gov/29590460/', async () => null)).toBeNull()
  })
})

describe('getRecord', () => {
  afterEach(() => vi.unstubAllGlobals())
  const url = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?id=1'
  it('tries again after a dropped connection', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('dropped')).mockResolvedValue(new Response('record'))
    vi.stubGlobal('fetch', fetch)
    expect(await getRecord(url)).toBe('record')
  })
  it('sends PubMed no more than three requests a second', async () => {
    const times: number[] = []
    vi.stubGlobal('fetch', async () => (times.push(Date.now()), new Response('record')))
    await Promise.all([1, 2, 3, 4].map(() => getRecord(url)))
    expect(times[3]! - times[0]!).toBeGreaterThanOrEqual(950)
  })
})
