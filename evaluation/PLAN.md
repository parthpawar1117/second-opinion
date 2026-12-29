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
