import { cleanUrl } from './answer'
import { findNumbers } from './numbers'
import { traceLink, type Claim, type Opener, type Trace } from './trace'

const MAX_URL = 2048
const MAX_ABOUT = 2000
const MAX_PAGE = 200_000

export interface CheckRequest {
  url: string
  claim: Claim
  /** Text the person copied from a page we could not open. */
  pageText?: string
}
export type CheckResult = Trace & { pasted?: boolean }

/** Reads an untrusted request body. Anything unexpected gives null. */
export function readRequest(body: unknown): CheckRequest | null {
  if (typeof body !== 'object' || body === null) return null
  const { url, number, about, pageText } = body as Record<string, unknown>
  if (typeof url !== 'string' || url.length > MAX_URL || typeof number !== 'string' || number.length > 100) return null
  const link = cleanUrl(url)
  const [found, second] = findNumbers(number)
  if (!link || !found) return null
  const claim: Claim = { value: found.value, step: found.step, kind: found.kind }
  if (second?.kind === found.kind) claim.or = { value: second.value, step: second.step, kind: second.kind }
  if (typeof about === 'string') claim.about = about.slice(0, MAX_ABOUT)
  return typeof pageText === 'string' && pageText.trim() ? { url: link, claim, pageText: pageText.slice(0, MAX_PAGE) } : { url: link, claim }
}

export async function check({ url, claim, pageText }: CheckRequest, open: Opener): Promise<CheckResult> {
  if (!pageText) return traceLink(url, claim, open)
  const blocks = pageText.split(/\n+/).map((t) => ({ text: t.replace(/\s+/g, ' ').trim(), links: [] })).filter((b) => b.text)
  const pasted: Opener = async (u) => (u === url ? { status: 'ok', url, finalUrl: url, page: { title: '', siteName: '', blocks } } : open(u))
  return { ...(await traceLink(url, claim, pasted)), pasted: true }
}
