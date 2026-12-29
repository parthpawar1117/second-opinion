import type { Trace } from './trace'

export interface AiResult {
  name: string
  traces: Trace[]
}
export type VerdictKind = 'one-source' | 'some-share' | 'different' | 'not-enough'
export interface Verdict {
  kind: VerdictKind
  ais: number
  /** Different websites the AIs linked to. */
  websites: number
  /** Proved sources only, most shared first. */
  sources: { id: string; name: string; ais: string[] }[]
}

const site = (url: string) => new URL(url).hostname.replace(/^www\./, '')

/** AIs whose every link opened and gave a different number. */
export const otherNumbers = (results: AiResult[]): string[] =>
  results.filter((r) => r.traces.length > 0 && r.traces.every((t) => t.reason === 'other-number')).map((r) => r.name)

/** Joins answers on proved sources only. A likely source is shown to the person but never counted. */
export function judge(results: AiResult[]): Verdict {
  const sources = new Map<string, { id: string; name: string; ais: string[] }>()
  for (const { name, traces } of results)
    for (const { label, origin } of traces) {
      if (label !== 'proved' || !origin) continue
      const source = sources.get(origin.id) ?? { ...origin, ais: [] }
      if (!source.ais.includes(name)) source.ais.push(name)
      sources.set(origin.id, source)
    }
  const list = [...sources.values()].sort((a, b) => b.ais.length - a.ais.length)
  const allProved = results.every((r) => list.some((s) => s.ais.includes(r.name)))

  let kind: VerdictKind = 'not-enough'
  if (results.length > 1) {
    if (allProved && list.length === 1) kind = 'one-source'
    else if (list.some((s) => s.ais.length > 1)) kind = 'some-share'
    else if (allProved) kind = 'different'
  }
  return { kind, ais: results.length, websites: new Set(results.flatMap((r) => r.traces.map((t) => site(t.url)))).size, sources: list }
}
