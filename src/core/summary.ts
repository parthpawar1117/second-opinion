import type { Verdict } from './verdict'

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const named = (s: { id: string; name: string }) => (/^(?:doi|pmid):/.test(s.id) ? `one research paper, “${s.name}”` : s.name)

/** The result in plain words. It never says a number is right or wrong. */
export function summarise(verdict: Verdict, numbersMatch: boolean, otherNumber: string[] = []): { headline: string; detail: string } {
  const { kind, ais, websites, sources } = verdict
  const top = sources[0]
  const mismatch =
    otherNumber.length === 0 ? ''
    : otherNumber.length === 1 ? `${otherNumber[0]}’s link gives a different number.`
    : `${otherNumber.slice(0, -1).join(', ')} and ${otherNumber.at(-1)} link to pages with different numbers.`
  const differ = `${numbersMatch ? '' : ' The numbers are not the same, so look at the year and what each one counts.'}${mismatch && ` ${mismatch}`}`

  if (kind === 'one-source' && top)
    return {
      headline: `${count(ais, 'AI')}. ${count(websites, 'website')}. 1 source.`,
      detail: `Every answer leads back to ${named(top)}. Treat this as one opinion, not ${ais === 2 ? 'two' : 'three'}. That does not mean the number is wrong.${differ}`,
    }
  if (kind === 'some-share' && top)
    return {
      headline: `${top.ais.length} of ${count(ais, 'AI')} share one source.`,
      detail: `${top.ais.length === 2 ? `${top.ais.join(' and ')} both` : `${top.ais.slice(0, -1).join(', ')} and ${top.ais.at(-1)} all`} lead back to ${named(top)}.${differ}`,
    }
  if (kind === 'different')
    return {
      headline: `${count(ais, 'AI')}. ${count(sources.length, 'different source')}.`,
      detail: `Each answer leads back to someone else.${numbersMatch ? ' If they counted separately, this agreement means more.' : differ}`,
    }
  const proved = new Set(sources.flatMap((s) => s.ais)).size
  return {
    headline: mismatch || 'We can’t tell yet.',
    detail: `${mismatch && 'We opened the page and could not find the AI’s number there. '}We could prove the source for ${proved} of ${count(ais, 'answer')}. Open the steps below to see what stopped us. You can paste the text of a blocked page.`,
  }
}
