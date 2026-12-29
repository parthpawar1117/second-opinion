/** Real answers, collected on 29 December 2026. */
export interface Example {
  id: string
  question: string
  answers: { name: string; text: string }[]
  /** Something the answers themselves get wrong or leave out. */
  note?: string
}

export const EXAMPLES: Example[] = [
  {
    id: 'steps',
    question: 'How much does walking 7,000 steps a day lower the risk of death?',
    answers: [
      { name: 'ChatGPT', text: '47% lower risk\n\nA 2025 systematic review and meta-analysis found that 7,000 daily steps were associated with a 47% lower risk of death from all causes, compared with walking 2,000 steps daily.\n\nSource: [The Lancet Public Health – 2025 systematic review](https://pubmed.ncbi.nlm.nih.gov/40713949/)' },
      { name: 'Gemini', text: '47% lower risk of all-cause mortality compared to very low activity levels (~2,000 steps/day), according to a 2025 systematic review and meta-analysis of 57 studies published in The Lancet Public Health.\n\nSources: [Hindustan Times](https://www.hindustantimes.com/lifestyle/health/walking-just-7k-steps-daily-can-reduce-risk-of-death-47-lower-cardiovascular-disease-incidence-25-lancet-study-10k-101753334398446.html), [American College of Cardiology](https://www.acc.org/latest-in-cardiology/journal-scans/2025/07/30/13/38/how-many-steps-a-day).' },
      { name: 'Perplexity', text: 'Walking 7,000 steps: 47% lower risk of death. A Lancet Public Health meta-analysis found 7,000 steps a day was linked to a 47% lower all-cause mortality risk than 2,000 steps. [thelancet](https://www.thelancet.com/journals/lanpub/article/PIIS2468-2667(25)00164-1/fulltext) The benefit is almost the same as at 10,000 steps. [sciencedaily](https://www.sciencedaily.com/releases/2025/07/250726234359.htm)' },
    ],
  },
  {
    id: 'jobs',
    question: 'How many jobs will AI replace by 2030?',
    note: 'Look closer: this 92 million covers every change in the job market, not AI alone. Of the three, only Perplexity said so. We check who made a number, not whether it answers your question.',
    answers: [
      { name: 'ChatGPT', text: '92 million jobs\n\nThe World Economic Forum\'s Future of Jobs Report 2025 projects that 92 million existing jobs could be displaced globally by 2030.\n\nSource: [World Economic Forum – Future of Jobs Report 2025](https://www.weforum.org/publications/the-future-of-jobs-report-2025/2-jobs-outlook)' },
      { name: 'Gemini', text: 'Jobs AI will replace by 2030: 92 million jobs are projected to be displaced globally by technology by 2030—though 170 million new jobs are expected to be created—according to the World Economic Forum projections cited by [JobZone Risk](https://jobzonerisk.com/stats/what-jobs-will-ai-replace-by-2030).' },
      { name: 'Perplexity', text: 'The WEF\'s Future of Jobs 2025 estimates 92 million jobs displaced by 2030 from all labour-market trends, including AI, not AI alone. It also projects 170 million created, a net gain of 78 million. [weforum](https://www.weforum.org/publications/the-future-of-jobs-report-2025/2-jobs-outlook)' },
    ],
  },
  {
    id: 'internet',
    question: 'How many people in India use the internet?',
    answers: [
      { name: 'ChatGPT', text: '958 million\n\nApproximately 95.8 crore active internet users. This represents nearly 1 billion internet users.\n\nSource: [IAMAI–Kantar, Internet in India report](https://www.iamai.in/media/press-releases/india-s-internet-user-base-reaches-cusp-of-1-billion-led-by-ai-adoption)' },
      { name: 'Perplexity', text: 'TRAI counted 1,133.54 million internet subscribers at the end of September 2026. Of those, 1,107.68 million were broadband. [trai.gov](https://www.trai.gov.in/sites/default/files/2026-12/QPIR_01122026.pdf)' },
    ],
  },
]
