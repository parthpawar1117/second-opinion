'use client'

import { useMemo, useRef, useState, type ClipboardEvent } from 'react'
import { readAnswer, type Answer, type AnswerNumber } from '../core/answer'
import type { CheckResult } from '../core/check'
import { sameNumber } from '../core/numbers'
import { summarise } from '../core/summary'
import { judge, otherNumbers } from '../core/verdict'
import { EXAMPLES, type Example } from './examples'
import { textWithLinks } from './paste'
import savedChecks from './saved-checks.json'
import { SourceMap } from './SourceMap'
import { explain, site, tagOf } from './words'

const NAMES = ['ChatGPT', 'Gemini', 'Perplexity', 'Claude', 'Copilot', 'Grok', 'Other AI']
const MAX_LINKS = 5

interface Box {
  name: string
  text: string
  /** Which number to check. Null means our own choice. */
  pick: number | null
}
interface Row {
  name: string
  number: AnswerNumber
  about: string
  links: string[]
}
const empty = (): Box[] => NAMES.slice(0, 3).map((name) => ({ name, text: '', pick: null }))
const keyOf = (row: Row, url: string) => `${row.number.raw}|${url}`
const saved = savedChecks as unknown as Record<string, Record<string, CheckResult>>

function toRows(boxes: Box[], read: Answer[], question: string): Row[] {
  return boxes.flatMap((box, i) => {
    const answer = read[i]!
    const number = box.pick === null ? answer.main : answer.numbers[box.pick]
    const links = answer.links.slice(0, MAX_LINKS).map((l) => l.url)
    return number && links.length ? [{ name: box.name, number, about: `${question} ${box.text}`.slice(0, 2000), links }] : []
  })
}

export function Checker() {
  const [boxes, setBoxes] = useState<Box[]>(empty)
  const [question, setQuestion] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [results, setResults] = useState<Record<string, CheckResult>>({})
  const [busy, setBusy] = useState(false)
  const [leftOut, setLeftOut] = useState<string[]>([])
  const [example, setExample] = useState<Example | null>(null)
  const [fromSaved, setFromSaved] = useState(false)
  const [error, setError] = useState('')
  const run = useRef(0)
  const resultRef = useRef<HTMLElement>(null)

  const read = useMemo(() => boxes.map((b) => readAnswer(b.text, question)), [boxes, question])
  const filled = boxes.filter((b) => b.text.trim())
  const ready = toRows(boxes, read, question)
  const names = new Set(filled.map((b) => b.name))
  const unusable = boxes.flatMap((b, i) => (b.text.trim() && !ready.some((r) => r.name === b.name) ? [`${b.name}’s answer has no ${read[i]!.links.length ? 'number' : 'links'}`] : []))
  const problem =
    filled.length < 2 ? 'Paste at least two answers to the same question.'
    : names.size < filled.length ? 'Choose a different AI name for each answer.'
    : ready.length < 2 ? `${unusable.join(', and ')}. We need two answers with a number and links. Ask the AI to link every source, then paste again.`
    : ''
  const hint = problem || (unusable.length ? `${unusable.join(', and ')}, so we will leave it out.` : '')

  const stop = () => {
    run.current++
    setExample(null)
    setRows(null)
    setBusy(false)
    setError('')
  }
  const change = (i: number, next: Partial<Box>) => {
    setBoxes((all) => all.map((b, j) => (j === i ? { ...b, ...next } : b)))
    stop()
  }

  const showResult = () => requestAnimationFrame(() => resultRef.current?.focus())

  async function ask(row: Row, url: string, pageText?: string): Promise<CheckResult> {
    const response = await fetch('/api/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url, number: row.number.raw, about: row.about, pageText }),
    })
    const body = await response.json().catch(() => ({ error: 'The checker did not answer.' }))
    if (!response.ok) throw new Error(body.error)
    return body
  }

  async function start(next: Row[]) {
    const id = ++run.current
    setRows(next)
    setResults({})
    setLeftOut(unusable)
    setFromSaved(false)
    setError('')
    setBusy(true)
    showResult()
    await Promise.all(
      next.flatMap((row) =>
        row.links.map(async (url) => {
          try {
            const result = await ask(row, url)
            if (run.current === id) setResults((all) => ({ ...all, [keyOf(row, url)]: result }))
          } catch (e) {
            if (run.current === id) setError(e instanceof Error && e.message !== 'Failed to fetch' ? e.message : 'The connection dropped. Check your internet and try again.')
          }
        }),
      ),
    )
    if (run.current === id) setBusy(false)
  }

  function useExample(example: Example) {
    run.current++
    setExample(example)
    const next = [...example.answers.map((a) => ({ ...a, pick: null }))]
    setBoxes(next)
    setQuestion(example.question)
    setBusy(false)
    setError('')
    const nextRows = toRows(next, next.map((b) => readAnswer(b.text, example.question)), example.question)
    const known = saved[example.id]
    if (known && nextRows.every((r) => r.links.every((u) => known[keyOf(r, u)]))) {
      setRows(nextRows)
      setResults(known)
      setLeftOut([])
      setFromSaved(true)
      showResult()
    } else void start(nextRows)
  }

  async function addPageText(row: Row, url: string, text: string) {
    try {
      const result = await ask(row, url, text)
      setResults((all) => ({ ...all, [keyOf(row, url)]: result }))
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
      return false
    }
  }

  return (
    <>
      <section className="examples" aria-label="Examples">
        <p>New here? Open a real example:</p>
        <ul>
          {EXAMPLES.map((e) => (
            <li key={e.id}><button type="button" className="chip" onClick={() => useExample(e)}>{e.question}</button></li>
          ))}
        </ul>
      </section>

      <form className="answers" onSubmit={(e) => { e.preventDefault(); if (!problem) void start(ready) }}>
        <h2>Paste each AI’s answer to the same question</h2>
        <label className="question">What did you ask? <span>(optional, but it helps us find the right number)</span>
          <input type="text" value={question} maxLength={300} onChange={(e) => { setQuestion(e.target.value); stop() }} />
        </label>
        <div className="boxes">
          {boxes.map((box, i) => (
            <AnswerBox key={i} index={i} box={box} answer={read[i]!} onChange={(next) => change(i, next)} />
          ))}
        </div>
        <div className="actions">
          <button type="submit" className="primary" disabled={busy || !!problem}>{busy ? 'Checking…' : 'Find the real sources'}</button>
          {boxes.length < 3 && <button type="button" className="plain" onClick={() => setBoxes([...boxes, { name: NAMES.find((n) => !boxes.some((b) => b.name === n))!, text: '', pick: null }])}>Add another answer</button>}
          {filled.length > 0 && <button type="button" className="plain" onClick={() => { stop(); setBoxes(empty()); setQuestion('') }}>Clear</button>}
          <p className="hint" role="status">{filled.length > 0 ? hint : ''}</p>
        </div>
        <p className="privacy">We send the links, the number and your pasted text to our checker. Nothing is saved.</p>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {rows && (
        <section className="result" ref={resultRef} tabIndex={-1} aria-label="Result">
          <Result rows={rows} results={results} busy={busy} notes={[...leftOut.map((l) => `${l}, so it is not in this result.`), ...(example?.note ? [example.note] : [])]} onPageText={addPageText} />
          {fromSaved && <p className="saved">Saved check from 29 December 2026. <button type="button" className="link" onClick={() => void start(rows)}>Check it live</button></p>}
        </section>
      )}
    </>
  )
}

/** Each number once, at the place our own choice or its first mention has it. */
function choices({ numbers, main }: Answer) {
  const all = numbers.map((n, i) => ({ n, i }))
  return all.filter(({ n, i }) => n === main || (n.raw !== main?.raw && all.findIndex((o) => o.n.raw === n.raw) === i)).slice(0, 20)
}

function AnswerBox({ index, box, answer, onChange }: { index: number; box: Box; answer: Answer; onChange: (next: Partial<Box>) => void }) {
  const id = `answer-${index}`
  function paste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const text = textWithLinks(e.clipboardData.getData('text/html'))
    if (!text) return
    e.preventDefault()
    const { selectionStart, selectionEnd } = e.currentTarget
    onChange({ text: box.text.slice(0, selectionStart) + text + box.text.slice(selectionEnd), pick: null })
  }
  return (
    <div className="box">
      <label className="sr" htmlFor={`${id}-name`}>AI name</label>
      <select id={`${id}-name`} value={box.name} onChange={(e) => onChange({ name: e.target.value })}>
        {NAMES.map((n) => <option key={n}>{n}</option>)}
      </select>
      <label className="sr" htmlFor={id}>Answer from {box.name}</label>
      <textarea id={id} rows={8} value={box.text} placeholder="Paste the whole answer, with its links" onPaste={paste} onChange={(e) => onChange({ text: e.target.value, pick: null })} />
      {box.text.trim() && (
        <div className="found">
          {answer.numbers.length > 0 ? (
            <label>Number to check{' '}
              <select value={box.pick ?? Math.max(0, answer.numbers.indexOf(answer.main!))} onChange={(e) => onChange({ pick: Number(e.target.value) })}>
                {choices(answer).map(({ n, i }) => <option key={i} value={i}>{n.raw} · {n.sentence.length > 60 ? `${n.sentence.slice(0, 60)}…` : n.sentence}</option>)}
              </select>
            </label>
          ) : <span className="warn">No number found</span>}
          <span className={answer.links.length ? '' : 'warn'}>{answer.links.length === 0 ? 'No links found' : answer.links.length === 1 ? '1 link' : `${answer.links.length} links${answer.links.length > MAX_LINKS ? `, first ${MAX_LINKS} checked` : ''}`}</span>
        </div>
      )}
    </div>
  )
}

function Result({ rows, results, busy, notes, onPageText }: { rows: Row[]; results: Record<string, CheckResult>; busy: boolean; notes: string[]; onPageText: (row: Row, url: string, text: string) => Promise<boolean> }) {
  const [copied, setCopied] = useState(false)
  const checked = rows.map((r) => ({ name: r.name, traces: r.links.flatMap((u) => results[keyOf(r, u)] ?? []) }))
  const total = rows.reduce((n, r) => n + r.links.length, 0)
  const done = checked.reduce((n, r) => n + r.traces.length, 0)
  const verdict = judge(checked)
  const { headline, detail } = summarise(verdict, rows.every((r) => sameNumber(r.number, rows[0]!.number)), otherNumbers(checked))

  if (busy) return <p className="progress" role="status">Opening the pages: {done} of {total} done</p>
  if (done === 0) return null

  async function copy() {
    const lines = checked.flatMap((r) => r.traces.map((t) => `${r.name}: ${t.url} (${tagOf(t).text}${t.origin ? `, ${t.origin.name}` : ''})`))
    await navigator.clipboard.writeText([headline, detail, ...notes, '', ...lines].join('\n'))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Links often meet at one page. Its sentence is shown in full the first time only.
  const shown = new Set<string>()
  const isNew = (quote: string) => !shown.has(quote) && !!shown.add(quote)

  return (
    <>
      <h2 className={`headline ${verdict.kind}`} role="status">{headline}</h2>
      <p className="detail">{detail}</p>
      {notes.map((n) => <p key={n} className="aside">{n}</p>)}
      <SourceMap rows={rows.map((r, i) => ({ name: r.name, number: r.number.raw, traces: checked[i]!.traces }))} />
      <button type="button" className="plain" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy this result'}</button>
      <h3>The proof, step by step</h3>
      <ol className="proof">
        {rows.map((row) => (
          <li key={row.name}>
            <h4>{row.name} said <mark>{row.number.raw}</mark></h4>
            <ul>
              {row.links.map((url) => {
                const t = results[keyOf(row, url)]
                return t && <Evidence key={url} trace={t} fresh={t.steps.map((s) => isNew(s.quote))} onText={(text) => onPageText(row, url, text)} />
              })}
            </ul>
          </li>
        ))}
      </ol>
    </>
  )
}

function Evidence({ trace, fresh, onText }: { trace: CheckResult; fresh: boolean[]; onText: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  return (
    <li className="evidence">
      <p className="where">
        <span className={`tag ${tagOf(trace).style}`}>{tagOf(trace).text}</span>
        <a href={trace.url} target="_blank" rel="noopener noreferrer">{site(trace.url)}</a>
        {trace.pasted && <span className="note">from the text you pasted</span>}
      </p>
      <p>{explain(trace)}</p>
      {trace.steps.map((s, i) => fresh[i] ? (
        <blockquote key={s.url + s.quote} cite={s.url}>
          {s.quote}
          {trace.steps.some((o) => o.url !== s.url) && <cite> on <a href={s.url} target="_blank" rel="noopener noreferrer">{site(s.url)}</a></cite>}
        </blockquote>
      ) : (
        <p key={s.url + s.quote} className="note">Same sentence as shown above, on <a href={s.url} target="_blank" rel="noopener noreferrer">{site(s.url)}</a>.</p>
      ))}
      {trace.reason === 'not-opened' && trace.status !== 'unsafe' && (
        <details>
          <summary>Paste the page text yourself</summary>
          <p>Open the link, select all the text, copy it and paste it here.</p>
          <form onSubmit={async (e) => { e.preventDefault(); setSending(true); await onText(text); setSending(false) }}>
            <label className="sr" htmlFor={trace.url}>Text from {site(trace.url)}</label>
            <textarea id={trace.url} rows={4} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="plain" disabled={!text.trim() || sending}>{sending ? 'Checking…' : 'Check this text'}</button>
          </form>
        </details>
      )}
    </li>
  )
}
