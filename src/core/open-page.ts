import dns from 'node:dns'
import type { LookupFunction } from 'node:net'
import ipaddr from 'ipaddr.js'
import { Agent, fetch, type Response } from 'undici'
import type { Origin } from './credit'
import { extractHtml, extractPdf, type Page } from './extract'

export type OpenStatus =
  | 'ok' | 'blocked' | 'not-found' | 'timeout' | 'too-large' | 'unsupported' | 'unsafe' | 'empty' | 'failed'

export interface OpenResult {
  status: OpenStatus
  url: string
  finalUrl: string
  page: Page | null
  /** Set when the link is a research paper and the page is its official record. */
  paper?: Origin
}

export interface OpenOptions {
  timeoutMs?: number
  maxBytes?: number
  /** Only tests change these two, to reach their own local server. */
  allowAddress?: (ip: string) => boolean
  allowPort?: (port: string) => boolean
}

const MAX_REDIRECTS = 5
const MIN_READABLE = 200
const CHALLENGE = /just a moment|verify(?:ing)? (?:that )?you are (?:a )?human|are you a robot|captcha|access denied|request (?:was |has been )?blocked|pardon our interruption|think you (?:are|were) a bot|enable javascript and cookies/i
/** Block pages are short. A long article that mentions captchas is not one. */
const CHALLENGE_MAX = 1500

class OpenError extends Error {
  constructor(readonly status: OpenStatus) {
    super(status)
  }
}

export function isPublicAddress(ip: string): boolean {
  try {
    return ipaddr.process(ip).range() === 'unicast'
  } catch {
    return false
  }
}

/** Opens one page the way a careful visitor would. It never tries to get around a block. */
export async function openPage(url: string, options: OpenOptions = {}): Promise<OpenResult> {
  const { timeoutMs = 12_000, maxBytes = 15_000_000, allowAddress = isPublicAddress, allowPort = (p) => p === '' } = options
  const signal = AbortSignal.timeout(timeoutMs)
  // The address is checked at the moment of connecting, so a name cannot change its answer after the check.
  const agent = new Agent({ connect: { lookup: guardedLookup(allowAddress), timeout: timeoutMs } })
  let finalUrl = url

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const target = checkUrl(finalUrl, allowAddress, allowPort)
      finalUrl = target.href
      const response = await fetch(target, {
        dispatcher: agent,
        redirect: 'manual',
        signal,
        headers: { 'user-agent': 'SecondOpinion/0.1 (source checker)', accept: 'text/html,application/pdf;q=0.9,text/plain;q=0.8' },
      })
      const location = response.headers.get('location')
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel()
        finalUrl = resolve(location, target)
        continue
      }
      const page = await readPage(response, target.href, maxBytes)
      return { status: 'ok', url, finalUrl, page }
    }
    throw new OpenError('failed')
  } catch (error) {
    return { status: signal.aborted ? 'timeout' : statusOf(error), url, finalUrl, page: null }
  } finally {
    agent.destroy().catch(() => {})
  }
}

function resolve(location: string, from: URL): string {
  try {
    return new URL(location, from).href
  } catch {
    throw new OpenError('failed')
  }
}

function checkUrl(input: string, allowAddress: (ip: string) => boolean, allowPort: (port: string) => boolean): URL {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    throw new OpenError('unsafe')
  }
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const safe =
    (url.protocol === 'https:' || url.protocol === 'http:') &&
    !url.username && !url.password && allowPort(url.port) &&
    (!ipaddr.isValid(host) || allowAddress(host))
  if (!safe) throw new OpenError('unsafe')
  return url
}

function guardedLookup(allowAddress: (ip: string) => boolean): LookupFunction {
  return (hostname, options, callback) => {
    dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, '', 0)
      const first = addresses[0]
      if (!first || !addresses.every((a) => allowAddress(a.address))) return callback(new OpenError('unsafe'), '', 0)
      if (options.all) callback(null, addresses)
      else callback(null, first.address, first.family)
    })
  }
}

async function readPage(response: Response, url: string, maxBytes: number): Promise<Page> {
  const { status } = response
  if (status === 404 || status === 410) throw new OpenError('not-found')
  if ([401, 402, 403, 407, 429, 451, 503].includes(status)) throw new OpenError('blocked')
  if (!response.ok) throw new OpenError('failed')

  const type = (response.headers.get('content-type') ?? '').toLowerCase()
  const isPdf = type.includes('application/pdf')
  if (!isPdf && type && !/text\/(?:html|plain)|application\/xhtml/.test(type)) throw new OpenError('unsupported')

  const data = await readBytes(response, maxBytes)
  const page = isPdf || startsLikePdf(data) ? await extractPdf(data) : extractHtml(decode(data, type), url)
  const length = page.blocks.reduce((n, b) => n + b.text.length, 0)
  if (length < CHALLENGE_MAX && CHALLENGE.test([page.title, ...page.blocks.map((b) => b.text)].join(' '))) throw new OpenError('blocked')
  if (length < MIN_READABLE) throw new OpenError('empty')
  return page
}

async function readBytes(response: Response, maxBytes: number): Promise<Uint8Array> {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of response.body ?? []) {
    size += chunk.length
    if (size > maxBytes) throw new OpenError('too-large')
    chunks.push(chunk)
  }
  const data = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    data.set(chunk, offset)
    offset += chunk.length
  }
  return data
}

const startsLikePdf = (data: Uint8Array) => String.fromCharCode(...data.subarray(0, 5)) === '%PDF-'

function decode(data: Uint8Array, contentType: string): string {
  const head = new TextDecoder('latin1').decode(data.subarray(0, 2048))
  const label = /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ?? 'utf-8'
  try {
    return new TextDecoder(label).decode(data)
  } catch {
    return new TextDecoder().decode(data)
  }
}

function statusOf(error: unknown): OpenStatus {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (e instanceof OpenError) return e.status
    if (e instanceof AggregateError) {
      const inner = e.errors.find((x) => x instanceof OpenError)
      if (inner) return inner.status
    }
  }
  return 'failed'
}
