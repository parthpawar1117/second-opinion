import { Parser } from 'htmlparser2'
import type { Origin } from './credit'
import type { Block } from './extract'
import type { OpenResult } from './open-page'

export type PaperId = { type: 'pmid' | 'pmc' | 'doi' | 'pii'; id: string }
export type GetText = (url: string) => Promise<string | null>

const NCBI = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils'
const CROSSREF = 'https://api.crossref.org/works'

/** Recognises a research paper from its address alone. */
export function paperId(link: string): PaperId | null {
  const url = new URL(link)
  const host = url.hostname
  const path = decodeURIComponent(url.pathname)
  if (/(?:^|\.)ncbi\.nlm\.nih\.gov$/.test(host)) {
    const pmc = /\/articles\/(?:PMC)?(\d+)/i.exec(path)?.[1]
    if (pmc) return { type: 'pmc', id: pmc }
    const pmid = (host.startsWith('pubmed.') ? /^\/(\d+)/ : /^\/pubmed\/(\d+)/).exec(path)?.[1] ?? /^\d+$/.exec(url.searchParams.get('list_uids') ?? '')?.[0]
    return pmid ? { type: 'pmid', id: pmid } : null
  }
  const nature = /(?:^|\.)nature\.com$/.test(host) && /^\/articles\/([a-z]*\d[\w-]+)/.exec(path)?.[1]
  if (nature) return { type: 'doi', id: `10.1038/${nature}` }
  const elife = /(?:^|\.)elifesciences\.org$/.test(host) && /^\/articles\/(\d+)/.exec(path)?.[1]
  if (elife) return { type: 'doi', id: `10.7554/elife.${elife}` }
  const doi = /\/(10\.\d{4,9}\/[^\s?#]+)/.exec(path)?.[1]
  if (doi) return { type: 'doi', id: doi.replace(/(?:\.pdf|\.full(?:\.pdf)?|\/(?:full|fulltext|abstract|pdf|epdf|html))$/i, '').toLowerCase() }
  const pii = /\bPII(S[\dX()-]+)/.exec(path)?.[1]
  // The Lancet journals build the DOI from this number, so no search is needed.
  if (pii?.includes('(')) return { type: 'doi', id: `10.1016/${pii.toLowerCase()}` }
  return pii ? { type: 'pii', id: pii.replace(/[^\dSX]/g, '') } : null
}

/** Some records keep every heading inside one paragraph. */
const HEADING = /(?<=[.!?)]\s+)(?=(?:Background|Introduction|Objectives?|Aims?|Methods?|Materials and Methods|Results|Findings|Discussion|Conclusions?|Interpretation)\s*:)/i

const plain = (xml: string) => {
  let text = ''
  const parser = new Parser({ ontext: (t) => void (text += t) }, { decodeEntities: true })
  parser.end(xml)
  return text.replace(/\s+/g, ' ').trim()
}

/** Reads a paper's official record, because journal sites often turn tools away. */
export async function openPaper(url: string, get: GetText): Promise<OpenResult | null> {
  const found = paperId(url)
  if (!found) return null
  const make = (paper: Origin, blocks: Block[]): OpenResult => ({
    status: 'ok', url, finalUrl: url, paper, page: { title: paper.name, siteName: '', blocks },
  })

  const pubmed = async (pmid: string): Promise<OpenResult | null> => {
    const xml = await get(`${NCBI}/efetch.fcgi?db=pubmed&id=${pmid}&retmode=xml`)
    if (!xml) return null
    const title = plain(/<ArticleTitle[^>]*>([\s\S]*?)<\/ArticleTitle>/.exec(xml)?.[1] ?? '').replace(/\.$/, '')
    if (!title) return null
    const own = (xml.split('<PubmedData>')[1] ?? '').split('<ReferenceList>')[0] ?? ''
    const doi = /<ArticleId IdType="doi">([^<]+)</.exec(own)?.[1]
    const blocks = [...xml.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)].flatMap(([, attributes = '', body = '']) => {
      const label = /Label="([^"]*)"/.exec(attributes)?.[1]
      return `${label ? `${label}: ` : ''}${plain(body)}`.split(HEADING).map((text) => ({ text: text.trim(), links: [] }))
    })
    return make({ id: doi ? `doi:${plain(doi).toLowerCase()}` : `pmid:${pmid}`, name: title }, blocks)
  }

  if (found.type === 'pmid') return pubmed(found.id)
  if (found.type === 'pmc') {
    const summary = await get(`${NCBI}/esummary.fcgi?db=pmc&id=${found.id}&retmode=json`)
    const ids = readJson(summary)?.result?.[found.id]?.articleids as { idtype: string; value: string }[] | undefined
    const pmid = ids?.find((i) => i.idtype === 'pmid')?.value
    return pmid && /^\d+$/.test(pmid) ? pubmed(pmid) : null
  }

  const answer = readJson(await get(found.type === 'doi' ? `${CROSSREF}/${encodeURIComponent(found.id)}` : `${CROSSREF}?filter=alternative-id:${found.id}&rows=1`))
  const work = found.type === 'doi' ? answer?.message : answer?.message?.items?.[0]
  if (!work?.DOI || !work.title?.[0]) return null
  const doi = String(work.DOI).toLowerCase()
  if (work.abstract) {
    const sections = String(work.abstract).split(/<\/jats:p>/).map(plain).filter(Boolean)
    return make({ id: `doi:${doi}`, name: plain(work.title[0]) }, sections.map((text) => ({ text, links: [] })))
  }
  const search = readJson(await get(`${NCBI}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(`${doi}[doi]`)}&retmode=json`))
  const pmids: unknown[] = search?.esearchresult?.idlist ?? []
  return pmids.length === 1 && /^\d+$/.test(String(pmids[0])) ? pubmed(String(pmids[0])) : null
}

/** Outside data: every field is checked where it is used. */
function readJson(text: string | null): any {
  try {
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

const PUBMED_GAP = 340
let nextPubmed = 0

/** PubMed allows three requests a second, so requests wait their turn. */
async function waitForTurn(url: string): Promise<void> {
  if (!url.startsWith(NCBI)) return
  const turn = Math.max(Date.now(), nextPubmed)
  nextPubmed = turn + PUBMED_GAP
  await new Promise((r) => setTimeout(r, turn - Date.now()))
}

/** Fetches one official record. These two hosts are fixed, so no user address reaches this function. */
export const getRecord: GetText = async (url) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    await waitForTurn(url)
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'SecondOpinion/0.1 (source checker)' } })
      if (response.ok) return await response.text()
      if (response.status !== 429 && response.status < 500) return null
    } catch {
      // A dropped connection gets another try below.
    }
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
  }
  return null
}
