import type { CheckResult } from '../core/check'
import { site, tagOf } from './words'

interface MapRow {
  name: string
  number: string
  traces: CheckResult[]
}
const ROW = 68

/** Draws who said it, where they read it and who produced it. Lines that meet are the point. */
export function SourceMap({ rows }: { rows: MapRow[] }) {
  const pages = [...new Set(rows.flatMap((r) => r.traces.map((t) => t.url)))]
  const traces = rows.flatMap((r) => r.traces)
  const sources = [...new Map(traces.flatMap((t) => (t.origin ? [[t.origin.id, t.origin] as const] : []))).values()]
  const isProved = (id: string) => traces.some((t) => t.label === 'proved' && t.origin?.id === id)
  const height = Math.max(rows.length, pages.length, sources.length, 2) * ROW
  const y = (i: number, n: number) => ((i + 0.5) / n) * height
  const curve = (from: number, to: number) => `M0 ${from} C50 ${from} 50 ${to} 100 ${to}`

  const label = rows
    .map((r) => `${r.name} links to ${r.traces.map((t) => `${site(t.url)}, ${t.origin ? `source ${t.origin.name} (${tagOf(t).text.toLowerCase()})` : t.reason === 'other-number' ? 'which gives a different number' : 'source not known'}`).join('; ')}`)
    .join('. ')

  return (
    <div className="map" role="img" aria-label={label}>
      <div className="heads" aria-hidden="true"><span>AI</span><span>Page it linked</span><span>Who made the number</span></div>
      <div className="lanes" style={{ height }} aria-hidden="true">
        <div className="lane">{rows.map((r) => <div key={r.name} className="node ai"><b>{r.name}</b><small>{r.number}</small></div>)}</div>
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none">
          {rows.flatMap((r, i) => r.traces.map((t) => <path key={`${r.name}${t.url}`} d={curve(y(i, rows.length), y(pages.indexOf(t.url), pages.length))} />))}
        </svg>
        <div className="lane">{pages.map((u) => <div key={u} className="node"><span>{site(u)}</span>{traces.some((t) => t.url === u && t.reason === 'other-number') && <small className="warn">different number</small>}</div>)}</div>
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none">
          {[...new Map(traces.map((t) => [`${t.url}${t.origin?.id}`, t])).values()].map((t) =>
            t.origin && <path key={`${t.url}${t.origin.id}`} className={t.label} d={curve(y(pages.indexOf(t.url), pages.length), y(sources.findIndex((s) => s.id === t.origin!.id), sources.length))} />)}
        </svg>
        <div className="lane">
          {sources.length === 0 && <div className="node source likely"><span>Not known</span></div>}
          {sources.map((s) => <div key={s.id} className={`node source ${isProved(s.id) ? 'proved' : 'likely'}`} title={s.name}><span>{s.name}</span>{!isProved(s.id) && <small>only likely</small>}</div>)}
        </div>
      </div>
    </div>
  )
}
