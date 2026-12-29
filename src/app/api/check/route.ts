import { check, readRequest } from '../../../core/check'
import { openSource } from '../../../core/open-source'

export const maxDuration = 60

const MAX_BODY = 1_000_000
const PER_MINUTE = 60
const recent = new Map<string, { count: number; until: number }>()

/** A light limit for each server instance, so the checker cannot be used to flood another site. */
function tooMany(who: string): boolean {
  const now = Date.now()
  if (recent.size > 5000) for (const [key, entry] of recent) if (entry.until < now) recent.delete(key)
  const entry = recent.get(who)
  if (!entry || entry.until < now) {
    recent.set(who, { count: 1, until: now + 60_000 })
    return false
  }
  return ++entry.count > PER_MINUTE
}

export async function POST(request: Request) {
  if (tooMany(request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'))
    return Response.json({ error: 'Too many checks. Please wait a minute.' }, { status: 429 })
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return Response.json({ error: 'That text is too long.' }, { status: 413 })

  const input = readRequest(await request.json().catch(() => null))
  if (!input) return Response.json({ error: 'We need one web link and one number.' }, { status: 400 })
  return Response.json(await check(input, openSource), { headers: { 'cache-control': 'no-store' } })
}
