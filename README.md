# Second Opinion

**Try it: [second-opinion-silk.vercel.app](https://second-opinion-silk.vercel.app)** (no account needed)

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

Each link gets one of four labels:

| Label | Meaning | Counted? |
|---|---|---|
| **Proved** | The page itself ties the number to its source | Yes |
| **Likely** | A source is named nearby, but not tied to the number | No |
| **Not known** | Blocked page, number not found, or no source named | No |
| **Different number** | The page was read, the AI's number was not found, and the page gives another number for the same kind of thing. Up to two sentences are shown, so you can judge | No |

**No AI makes the decision.** Fixed rules read the pages, so you can follow every step. There is no API key and no login. The app does not save what you paste.

## Does it work?

I have no regular users yet. What I have is a test you can run again.

I tested it four times, each time on questions it had never seen. **It passed one test and failed three.** Each time I locked the code, wrote down the real source of every link, committed that, and then ran the tool once. All four results are published.

| Result | Test 1 | Test 2 | Test 3 | Test 4 |
|---|---|---|---|---|
| Links | 42 | 41 | 34 | 46 |
| Proved, and right | 10 | 12 | 3 | 11 |
| **Proved, but wrong** | **4** | **1** | **3** | **5** |
| Missed: the page shows its source, the tool did not prove it | 21 | 21 | 17 | 14 |
| Page shows no usable source, and the tool said so | 3 | 3 | 6 | 11 |
| The page could not be checked by reading either | 4 | 4 | 5 | 5 |
| **Right when it says "Proved"** | **10 of 14** | **12 of 13** | **3 of 6** | **11 of 16** |
| Pairs of answers wrongly joined | 1 | 0 | 0 | 0 |

The goal, set before every test, was at least 9 of every 10 "Proved" labels right and no more than 2 wrong joins. Over all four tests, 36 of 49 "Proved" labels were right. So please **read the sentence shown under each label** before you rely on it.

**What the tool is best at.** Its headline, "these answers share one source", was wrong for one pair of answers in four tests.

**What each test taught me:**

| Test | What went wrong | What changed |
|---|---|---|
| 1 | WHO pages reported someone else's study, and the tool credited the WHO | It looks for signs of other people's work |
| 2 | A UNICEF report gives its source in footnote 33, and the tool missed it | Not fixed yet |
| 3 | It read the end of a report's title as an organisation, trusted a number from a speech, and credited a paper for the writer's own sum | It knows when a site names its own report, and no longer counts speeches |
| 4 | A WHO page marks its number with a plain "(1)" that points to another institute. This caused 4 of the 5 mistakes | It follows the "(1)" to the reference list |

**The current code is newer than test 4.** It fixes the mistakes from tests 3 and 4, but it has not had a hidden test of its own. On the old links it now looks much better, and that proves little, because I used those links to fix it.

**The live site and the tests ran in different places.** The tests ran on my own computer in India. The live site runs on a server in Mumbai. On the 57 practice links, the two gave nearly the same results. If a site refuses our checker, the tool does not try to get around it. It shows "Not known", and you can paste the page's text instead.

**"Different number" has not had a hidden test.** It stays off for research papers and very long reports, where the tool may miss a number that is there.

The tested code is tagged `hidden-test-code`, `hidden-test-2-code`, `hidden-test-3-code` and `hidden-test-4-code`. The real sources were recorded by an AI assistant reading each page, not by an independent person, so please check them: [test 1](evaluation/hidden.csv), [test 2](evaluation/hidden-2.csv), [test 3](evaluation/hidden-3.csv), [test 4](evaluation/hidden-4.csv), [practice](evaluation/practice.csv). Rules and notes: [PLAN.md](evaluation/PLAN.md).

**An earlier mistake, already fixed.** A gold figure sat on the World Gold Council's own website, so the tool said the Council made it. A small footnote on the number credits *Metals Focus*. The tool now looks for footnotes, and a test keeps it that way.

See every link and every miss: [test 1](evaluation/results/hidden.md), [test 2](evaluation/results/hidden-2.md), [test 3](evaluation/results/hidden-3.md), [test 4](evaluation/results/hidden-4.md), [practice](evaluation/results/practice.md).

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
npm test           # 315 tests, no internet needed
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
| Notice when a site speaks for its own report | [src/core/own.ts](src/core/own.ts) |
| Follow a number to its source | [src/core/trace.ts](src/core/trace.ts) |
| Join the answers | [src/core/verdict.ts](src/core/verdict.ts) |

Built with TypeScript, Next.js and React.

**Safety.** The server opens links that strangers paste, so it refuses private network addresses, checks again after every redirect, and limits size and time. It never tries to get around a blocked page. You can paste that page's text yourself instead.

## What does not work yet

- **Many pages cannot be read.** Some sites block tools, and some load their numbers later. You will see "Not known" often.
- **It checks one number at a time,** not every claim in an answer.
- **It checks who made a number, not what the number covers.** In the jobs example, 92 million is for every change in the job market, not AI alone.
- **It misses sources** named far from the number, or in ways its rules do not know.
- **It is best at Indian and global statistics in English.** It knows 132 publishers by name. Others work only when the page spells them out clearly.
- **One source does not mean wrong,** and different sources do not mean right. It never tells you what is true.
- Two reports can share the same data underneath. The tool stops at the publisher the page credits.

## Help improve it

The most useful thing you can send is a link it got wrong. Open an issue with the link, the number and who really made it. To add a publisher, add one line to [src/core/publishers.ts](src/core/publishers.ts) and a test.

## About

Made by Parth Pawar for IRYS Presents Prove & Build. All the code was written for this event, starting on 29 December 2026. It uses the open-source packages listed in [package.json](package.json).

MIT licence. See [LICENSE](LICENSE).
