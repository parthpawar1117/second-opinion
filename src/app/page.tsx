import { Checker } from '../components/Checker'

export default function Home() {
  return (
    <main>
      <header>
        <p className="brand">Second Opinion</p>
        <h1>Three AIs agree. Is that three opinions, or one?</h1>
        <p className="lead">ChatGPT, Gemini and Perplexity can link to different websites that all repeat the same report. Paste their answers and see who really made the number.</p>
      </header>
      <Checker />
      <section className="notes">
        <h2>How we decide</h2>
        <dl>
          <div><dt><span className="tag proved">Proved</span></dt><dd>The page itself ties the number to its source. Only these count in the result.</dd></div>
          <div><dt><span className="tag likely">Likely</span></dt><dd>A source is named close by, but the page does not tie it to the number. We show it and don’t count it.</dd></div>
          <div><dt><span className="tag unknown">Not known</span></dt><dd>The page is blocked, we could not find the number or no source is named. We never guess.</dd></div>
          <div><dt><span className="tag other">Different number</span></dt><dd>We read the page. We did not find the AI’s number, and the page gives a different one. We show it so you can judge.</dd></div>
        </dl>
        <p>No AI makes this decision. Fixed rules read the pages, and every step shows the sentence they used.</p>
        <p><strong>One source does not mean wrong.</strong> Official counts often have only one source. It means the AIs did not confirm each other.</p>
      </section>
    </main>
  )
}
