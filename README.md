# Second Opinion

> You ask ChatGPT, Gemini and Perplexity the same question. All three say 47%. They link to five different websites. It feels settled. Then you open the links, and all five lead back to one research paper.

**Paste two or three AI answers. See who really made the number.**

![Three AI answers and five websites, all leading back to one research paper](docs/result.png)

That picture is a real check from 29 December 2026: **3 AIs. 5 websites. 1 source.** The paper may well be right. But you got one opinion, not three.

## Who it is for

Anyone who asks a second AI "just to be sure", then has to put the number in an assignment, an article or a decision.

- **A student** has three AI answers for one figure in a report. *Before:* cite three links and hope. *Now:* cite the one report behind them.
- **A writer** sees two AIs give different numbers for internet users in India. *Before:* pick one. *Now:* see that one counts active users in a survey and the other counts subscriptions.
- **A person reading about their health** sees the same percentage everywhere. *Before:* "everyone says so". *Now:* it is one study, and here is its official record.

## Why this matters now

- AI answers now show links, and different links look like separate proof. One company compared 161,286 prompts on four AI tools and found that only 3.8% of the cited websites were shared by all four ([Writesonic, its own figure](https://writesonic.com/blog/ai-citation-source-overlap-study)). Different websites can still repeat one report.
- A 2025 study led by the EBU and the BBC reported serious sourcing problems in 31% of AI answers about news ([EBU](https://www.ebu.ch/research/open/report/news-integrity-in-ai-assistants)).

## What it does

1. Paste each answer. Copying from an AI normally drops the links; the page keeps them.
2. It finds the main number and the links in each answer. You can pick another number.
3. It opens each link, finds that number, and reads who the page credits for it.
4. It shows a map from each AI, to each website, to the source, with the exact sentence as proof.

Each link gets one of three labels:

| Label | Meaning | Counted? |
|---|---|---|
| **Proved** | The page itself ties the number to its source | Yes |
| **Likely** | A source is named nearby, but not tied to the number | No |
| **Not known** | Blocked page, missing number, or no source named | No |

**No AI makes the decision.** Fixed rules read the pages, so you can follow every step. There is no API key and no login. The app does not save what you paste.

## Does it work?

I have no regular users yet. What I have is a test you can run again.

**Hidden test, 29 December 2026: it did not reach the goal.** I locked the code, collected answers to 12 new questions from three AIs, wrote down the real source of all 42 links, and then ran the tool once.

| Result | Links |
|---|---|
| Proved, and right | 10 |
| **Proved, but wrong** | **4** |
| Missed: the page shows its source, the tool did not prove it | 21 |
| Page shows no usable source, and the tool said so | 3 |
| The page could not be checked by reading either | 4 |

When it said "Proved", it was right 10 times out of 14. My goal, set in advance, was 9 out of 10. One pair of answers was wrongly joined; the goal allowed up to two. It picked the right main number in 34 of 36 answers.

**Why it failed.** Three of the four mistakes are the same one: a World Health Organization page reports someone else's study, and the tool credited the WHO because it was their website. The fourth read "Working Group of Experts" as the name of an organisation.

**Practice links looked much better, and that is the lesson.** On 57 links I had used while building, that same code was right 33 times out of 33. A score on your own practice links says very little.

**Since then,** I have changed the code so these four pages are no longer marked "Proved" for the wrong source. The stricter rule has a cost: some pages it got right before are now only "Likely". I ran the same 42 links again to look for damage. One new label disagrees with my recorded source, and it wrongly joins two pairs of answers. Those links are now practice links, so this is not a new score. The next score needs new questions.

The code that was tested is tagged `hidden-test-code`. The real sources were committed before the run. They were recorded with the help of an AI assistant reading each page, not by an independent person, so please check them: [practice.csv](evaluation/practice.csv), [hidden.csv](evaluation/hidden.csv). Rules: [PLAN.md](evaluation/PLAN.md).

**An earlier mistake, already fixed.** A gold figure sat on the World Gold Council's own website, so the tool said the Council made it. A small footnote on the number credits *Metals Focus*. The tool now looks for footnotes, and a test keeps it that way.

See every link and every miss: [hidden test](evaluation/results/hidden.md), [practice](evaluation/results/practice.md).

## How is this different?

| Tool | What it checks |
|---|---|
| [Loki](https://github.com/Libr-AI/OpenFactVerification) | Whether a claim is true, by searching for evidence with AI models |
| [FactNews](https://github.com/pdsdm/FactNews) | Whether news outlets agree, using several AI models and a judge |
| [Verity](https://github.com/johnnyryan/Verity) | Whether an AI's answer holds up, using other AI models as critics |
| [A guide by Vincent Schmalbach](https://www.vincentschmalbach.com/find-repeated-evidence-across-ai-cited-pages/) (December 2026) | Whether cited pages share the same *text* |
| **Second Opinion** | Whether the numbers in different AI answers were *made by the same people* |

The first three try to tell you what is true. This one does not. The guide describes the same worry and finds copied wording; this tool follows credits, so it also works when every page is written differently. I searched on 29 December 2026 and did not find another tool that does this. If you know one, please open an issue.

The name is not unique. Several unrelated AI add-ons also use "second opinion".

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev        # then open http://localhost:3000
npm test           # 198 tests, no internet needed
npm run evaluate   # checks the 57 practice links on the live web
```

Try the three examples on the page first. They use saved results, so they open at once.

## How it is built

```
answer text → numbers and links → open page safely → find the number → who is credited? → join proved sources
```

| Step | File |
|---|---|
| Read numbers, including lakh and crore | [src/core/numbers.ts](src/core/numbers.ts) |
| Read an answer and its links | [src/core/answer.ts](src/core/answer.ts) |
| Open a page or PDF safely | [src/core/open-page.ts](src/core/open-page.ts) |
| Read a paper's official PubMed or Crossref record | [src/core/papers.ts](src/core/papers.ts) |
| Find who a sentence credits | [src/core/credit.ts](src/core/credit.ts) |
| Follow a number to its source | [src/core/trace.ts](src/core/trace.ts) |
| Join the answers | [src/core/verdict.ts](src/core/verdict.ts) |

Built with TypeScript, Next.js and React.

**Safety.** The server opens links that strangers paste, so it refuses private network addresses, checks again after every redirect, and limits size and time. It never tries to get around a blocked page. You can paste that page's text yourself instead.

## What does not work yet

- **Many pages cannot be read.** Some sites block tools, and some load their numbers later. You will see "Not known" often.
- **It checks one number at a time,** not every claim in an answer.
- **It misses sources** named far from the number, or in ways its rules do not know.
- **It is best at Indian and global statistics in English.** It knows 90 publishers by name. Others work only when the page spells them out clearly.
- **One source does not mean wrong,** and different sources do not mean right. It never tells you what is true.
- Two reports can share the same data underneath. The tool stops at the publisher the page credits.

## Help improve it

The most useful thing you can send is a link it got wrong. Open an issue with the link, the number and who really made it. To add a publisher, add one line to [src/core/publishers.ts](src/core/publishers.ts) and a test.

## About

Made by Parth Pawar for IRYS Presents Prove & Build. All the code was written for this event, starting on 29 December 2026. It uses the open-source packages listed in [package.json](package.json).

MIT licence. See [LICENSE](LICENSE).
