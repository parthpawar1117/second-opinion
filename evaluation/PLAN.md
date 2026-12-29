# How the tool is tested

Written on 29 December 2026, before the hidden answers were opened or run.

## Two sets of links

- **Practice** ([practice.csv](practice.csv)): 57 links from real AI answers. The tool was improved on these, so this score is not proof.
- **Hidden:** answers to new questions, kept outside this project. Nobody working on the code reads them until the code is finished.

## What counts as the right source

The organisation or paper that **the linked page credits** for the number. Read the page and write it down **before** seeing the tool's result.

- `none`: the page does not have the number, or names no source for it.
- `?`: the page cannot be read or the source cannot be decided. These links are counted and shown, but not scored.

## Rules for the hidden test

1. Finish the code and mark that commit with a tag.
2. Fill in the right source for every link.
3. Run the test once. If the internet or the test program itself fails, say so and publish both runs.
4. Do not change the tool and then report a new score on the same links.
5. Publish the numbers, including every wrong source and every miss.

## What is measured

1. **Wrong sources:** marked Proved, but not the real source. This is the worst mistake.
2. **Wrong joins:** two answers joined as one source when their sources differ.
3. **Right sources** out of all links where the page shows a source.
4. **Main number:** how often the tool picked the right number without help.

**Goal set in advance:** no more than 2 wrong joins, and at least 9 of every 10 "Proved" labels right. If it fails, the README will say it failed.

## Notes on the hidden test

- 12 questions, 42 links: ChatGPT 15, Gemini 15, Perplexity 12.
- The first Gemini and Perplexity answers were replies to an older chat, so the same 12 questions were asked again in new chats. Gemini failed once and was asked to try again.
- A YouTube suggestion under Gemini's last answer was left out, because it was not a source for an answer.
- Two main numbers were corrected by hand before the run ("45" to 47.4%, "200" to 200 million). They count as mistakes in choosing the number.
- The real sources were read by the AI assistant that also helped write the code. This is weaker than an independent check.
- After the code was locked, but before the run, the scorer was changed to accept two names for one source (for example "CAIT" and its full name). The tool itself was not changed.
- After the fixes, the same links were run again to look for damage. One label was still wrong: an ORF page was traced to "Varatharajan, 2020", while the recorded source is the National Institute of Urban Affairs, whose document cites Varatharajan. This also joined two pairs of answers wrongly.

## Second hidden test

Written on 29 December 2026, before any of these questions were asked. The first test failed, the tool was changed, and those 42 links are now practice links. The rules and the goal above stay the same.

Questions, asked in one message in a new chat with each AI:

1. How many tigers are there in India?
2. What percentage of the world's food is wasted every year?
3. How many people in India have diabetes?
4. How many hours a day do Indians spend on their phones?
5. How much e-waste does India produce every year?
6. How many children in India are out of school?
7. How many Indians travel abroad every year?
8. What percentage of Indian women work or look for work?
9. How much does sleeping too little raise the risk of type 2 diabetes?
10. How many electric vehicles are sold in India every year?
11. How many trees are cut down in the world every year?
12. What percentage of India's electricity comes from coal?

Decided in advance:

- Links to a site that our browser tool is not allowed to open are left out, never requested, and counted here.
- The tool is locked at the tag `hidden-test-2-code`.
- If an AI does not answer, it is asked again once, and that is written down.

### Notes on the second hidden test

- 41 links: ChatGPT 12, Gemini 17, Perplexity 12. ChatGPT gave no link for question 2. No link had to be left out.
- ChatGPT was asked twice. Its first answer was lost because the copy failed and the chat was closed, so the same questions were asked again in a new chat. It was used without signing in.
- Two main numbers were corrected by hand before the run ("47" to 47.44 million, and the "2" in "type 2" to 30%). They count as mistakes in choosing the number.
- Six pages the tool could not read properly were read another way (five in a normal browser, one large PDF directly), so they count as missed.
- The real sources were read by the AI assistant that also helped write the code.
- 12 of 13 is a pass, but the number is small. These links are now practice links.

## Third hidden test

A friend's review showed that everyday questions often ended in "Not known". The rules were improved using all earlier links and 39 links from 10 new practice questions. This test checks the improved rules on questions nobody has tried on the tool. The goal and the rules are the same as before.

1. How many people in the world go hungry?
2. How much does one sugary drink a day raise the risk of type 2 diabetes?
3. What percentage of internet traffic comes from bots?
4. How many languages are spoken in the world?
5. What percentage of couples meet online?
6. How much does the average Indian earn in a month?
7. How much does a data breach cost a company on average?
8. What percentage of workers in India have informal jobs?
9. How many species are threatened with extinction?
10. What percentage of global CO2 emissions comes from flying?

Decided in advance:

- The tool is locked at the tag `hidden-test-3-code`.
- The real source of every link is written down and committed before the tool is run on it. The tool is run once.
- Links to a site that our browser tool is not allowed to open are left out, never requested, and counted here.
- The result is published whether it passes or fails.

### Notes on the third hidden test

- **Failed.** 3 of 6 "Proved" labels were right. The goal was at least 9 of every 10. No answers were joined wrongly.
- 34 links: ChatGPT 8, Gemini 12, Perplexity 14. ChatGPT gave no link for questions 2 and 4, and was used without signing in. No link had to be left out.
- No main number had to be corrected by hand.
- Three links the tool could not open were read in a normal browser. Five links on five sites ask visitors to prove they are human; those were not read and are not scored.
- The real sources were read by the AI assistant that also helped write the code.
- These links are now practice links.

## Fourth hidden test

The third test failed because the tool did not see when a site speaks for its own report. General rules were added for that. This test checks them on questions nobody has tried on the tool. The goal and the rules are the same as before.

1. How many people in the world have depression?
2. What percentage of emails are spam?
3. How many people in the world have no internet access?
4. How much of the world's wealth does the richest 1% own?
5. How much does regular exercise lower the risk of dementia?
6. How many refugees are there in the world?
7. What percentage of Indian households own a car?
8. How many hours a week do Indians work on average?
9. What percentage of online reviews are fake?
10. How much forest does the world lose every year?
11. What percentage of adults in the world cannot read?
12. How much money do families in India spend on a child's education every year?

Decided in advance:

- The tool is locked at the tag `hidden-test-4-code`.
- The question is given to the tool together with each answer, because the live site does this. The first three tests left it out for most answers.
- The other decisions are the same as for the third test: real sources committed first, one run, and the result published whether it passes or fails.

### Notes on the fourth hidden test

- **Failed.** 11 of 16 "Proved" labels were right. The goal was at least 9 of every 10. No answers were joined wrongly.
- Two bugs caused all five wrong labels. Four times, a WHO page marked the number with a plain "(1)" that points to another institute, and the tool did not see the mark. Once, "(February 2026)" was read as an author and a year.
- 46 links: ChatGPT 10, Gemini 12, Perplexity 24. ChatGPT gave no link for questions 4 and 5, and was used without signing in. No link had to be left out.
- No main number had to be corrected by hand.
- Four links the tool could not open were read in a normal browser. Five links are not scored: one had a bad security certificate, two did not load, one opens only a library record, and one has many tables that do not settle the source.
- The real sources were read by the AI assistant that also helped write the code.
- These links are now practice links.
