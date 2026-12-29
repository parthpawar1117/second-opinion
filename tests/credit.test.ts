import { describe, expect, it } from 'vitest'
import { citationIn, creditsIn } from '../src/core/credit'

const ids = (s: string) => creditsIn(s).map((c) => c.id)

describe('creditsIn', () => {
  it.each([
    ['According to the Ministry of Road Transport and Highways (MoRTH), 1,84,769 people died.', ['morth']],
    ['By 2030, the World Economic Forum projects 92 million jobs will be displaced.', ['wef']],
    ["The WEF's Future of Jobs 2025 estimates 92 million jobs displaced.", ['wef']],
    ["The 'Road Accidents in India 2025' report showed 1,84,769 deaths.", ['morth']],
    ['As per the MCA, 6,789 recognised startups are categorized as closed.', ['mca']],
    ['OpenAI has revealed that a typical query uses 0.002ml of water.', ['openai']],
    ['Losses were ₹55,000 crore, according to National Crime Records Bureau data cited by Union Minister for Electronics & Information Technology.', ['ncrb']],
    ['Tigers number 3,167, a survey by the National Tiger Conservation Authority found.', ['ntca']],
    ['As per the 5th cycle of the All India Tiger Estimation 2022, India has 3,167 tigers.', ['ntca']],
    ['The estimate of two million deaths comes from the State of Global Air 2025 report.', ['soga']],
    ['Data centres use 1.5% of electricity (Source: IEA).', ['iea']],
  ])('reads %s', (sentence, expected) => expect(ids(sentence)).toEqual(expected))

  it('names a publisher it has never heard of', () => {
    const [c] = creditsIn('A study by the Prosus Growth Centre finds that 67 per cent are active.')
    expect(c).toMatchObject({ id: 'name:prosus growth centre', name: 'Prosus Growth Centre' })
  })
  it('returns both when two are credited', () => {
    expect(ids('The WHO estimates 5 million and the World Bank reports 4 million.')).toEqual(['who', 'world-bank'])
  })
  it.each([
    'India recorded 1,84,769 road deaths in 2025.',
    'The ministry said 1,84,769 people died.',
    'In New Delhi officials reported 506 deaths a day.',
    'Two-wheeler riders told us who they were.',
    'Many people use OpenAI tools on 5 devices.',
    'The United States reported 40,000 deaths.',
  ])('finds no publisher in: %s', (sentence) => expect(ids(sentence)).toEqual([]))
})

describe('short ways to credit a source', () => {
  it.each([
    ['The average is 2 hours and 21 minutes a day, per GWI.', ['gwi']],
    ['About 52.8% fail within five years (BLS Business Employment Dynamics, data through March 2026).', ['bls']],
    ['GWI’s latest figures indicate that people spend 2 hours and 21 minutes on social media.', ['gwi']],
    ['Budgets rose to ₹40.9 lakh, according to WedMeGood’s 6th annual wedding report.', ['wedmegood']],
  ])('reads %s', (sentence, expected) => expect(ids(sentence)).toEqual(expected))
  it.each([
    'It earned $40 per Google account.',
    // DataReportal passes on figures made by others.
    'People spend 2 hours a day on it, per DataReportal.',
    'The agency (WHO) met 40 people.',
    'Some 40 users of a chatbot (OpenAI makes one of them) agreed.',
  ])('finds no credit in: %s', (sentence) => expect(ids(sentence)).toEqual([]))
})

it('does not read a month and a year as an author', () => {
  expect(citationIn('Spam was 45% of email (February 2026).')).toBeNull()
  expect(citationIn('Spam was 45% of email (May, 2026).')).toBeNull()
})
