import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { test } from 'vitest'
import { findNumbers } from '../src/core/numbers'
import { openSource } from '../src/core/open-source'
import { traceLink, type Opener, type Trace } from '../src/core/trace'
import { readCsv, score, type Checked } from './score'

const AT_ONCE = 8
const file = process.env.CHECK ?? 'evaluation/practice.csv'

test('check every link', async () => {
  const rows = readCsv(readFileSync(file, 'utf8'))
  const opened = new Map<string, ReturnType<Opener>>()
  const open: Opener = (url) => {
    if (!opened.has(url)) opened.set(url, openSource(url))
    return opened.get(url)!
  }
  const done: (Checked & { url: string; trace: Trace })[] = new Array(rows.length)
  let next = 0
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < rows.length) {
        const i = next++
        const r = rows[i]!
        const claim = findNumbers(r.number!)[0]
        if (!claim) throw new Error(`Row ${i + 2}: "${r.number}" is not a number`)
        const trace = await traceLink(r.url!, { ...claim, about: r.about ?? '' }, open)
        done[i] = { question: r.question!, ai: r.ai!, truth: r.truth!, label: trace.label, origin: trace.origin, reason: trace.reason, url: r.url!, trace }
      }
    }),
  )

  const s = score(done)
  const picked = rows.filter((r) => r.picked !== undefined)
  const same = picked.filter((r) => r.picked === r.number).length
  const proved = s.right + s.wrong.length
  const lines = [
    `# Result for ${basename(file)}`,
    '',
    `Run on ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. Pages change, so a later run can differ.`,
    '',
    '| | Links |',
    '|---|---|',
    `| Checked | ${s.links} |`,
    `| Proved, and right | ${s.right} |`,
    `| **Proved, but wrong** | **${s.wrong.length}** |`,
    `| Missed: the page shows its source, we did not prove it | ${s.missed} |`,
    `| Page shows no source, and we said so | ${s.rightlyUnproved} |`,
    `| The page could not be checked by reading either | ${s.unchecked} |`,
    '',
    `Right when we say Proved: ${s.right} of ${proved}. Answers wrongly joined: ${s.wrongJoins.length}.`,
    ...(picked.length ? [`Main number chosen correctly: ${same} of ${picked.length} rows.`] : []),
    '',
    '| Question | AI | Website | Real source | We said | Why not |',
    '|---|---|---|---|---|---|',
    ...done.map((d) => `| ${d.question} | ${d.ai} | ${new URL(d.url).hostname.replace(/^www\./, '')} | ${d.truth} | ${d.label}${d.origin ? `: ${d.origin.name.slice(0, 60)}` : ''}${s.wrong.includes(d) ? ' **WRONG**' : ''} | ${d.reason === 'not-opened' ? d.trace.status : (d.reason ?? '')} |`),
    '',
  ]
  mkdirSync('evaluation/results', { recursive: true })
  const out = `evaluation/results/${basename(file, '.csv')}.md`
  writeFileSync(out, lines.join('\n'))
  console.log(`${lines.slice(4, 17).join('\n')}\nSaved to ${out}`)
})
