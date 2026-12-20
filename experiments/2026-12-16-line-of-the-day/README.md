# Line of the day: writing and judging motivational lines

**Date:** 2026-12-16 to 2026-12-17. **Result:** the 373 lines in `app/src/lib/quotes.json`, live since 2026-12-17. **Finding:** `docs/findings/2026-12-16-line-of-the-day-judging.md`.

## Question

Can agents write a year of short, harsh, original motivational lines for climbers that the owner would put on the home page, without the owner reading thousands of them?

## The agents (`.claude/agents/`)

| Agent | Model | Job |
|---|---|---|
| `motivational-writer` | Haiku | Writes numbered lists of lines (short, harsh, original, no clichés) |
| `motivational-judge` | Opus | A committed climber: would this line make you go and train right now? YES or NO |
| `motivational-clarity-judge` | Opus | Does the line make sense on the first read? YES or NO |

Agents were run as `general-purpose` subagents told to read the agent file and follow everything below its front matter (the session had been started outside the project, so the project's agents weren't loaded). Started from the project folder, they can be called by name.

## Method

```text
1. Model benchmark: 20 lines from each writer model, both motivation judges on each line
2. for each round (3 rounds):
     a. writers (Haiku) write 50 to 60 lines each, each writer on its own themes,
        given the lines already kept so they don't repeat them
     b. node pool.mjs <round>: drop exact and near duplicates (≥ 70 % shared words
        longer than 3 letters), also against everything judged before;
        split into batches of 100 in judge/
     c. two motivation judges answer every batch on their own: judge/<batch>.j1.txt, .j2.txt
     d. node keep.mjs <round>: keep a line only if both said YES -> kept.json
3. by hand: remove lines that encourage training on an injury; drop the longest to reach 500
4. clarity: node clarity.mjs <lines.json> <tag> writes clarity/b<N>.txt;
   a clarity judge answers each into clarity/b<N>.<tag>.txt; rerun to get clear-<tag>.json
5. the owner refined the clarity judge between runs (v1 to v4) and read random samples of 20
6. final: the lines the v3 judge passed (from the 500) that the v4 judge also passed
```

The scripts read and write next to themselves; their working files are ignored by git (`.gitignore`).

## Results

**Writer benchmark** (20 lines per model; lines both judges said YES to, with the judge as updated by the owner): Fable 10, Sonnet 9, Haiku 9, Opus 8 (Opus scored by the earlier judge). The owner chose Haiku: as good as Sonnet, much cheaper.

**Generation:**

| Round | Writers | Lines written | After removing duplicates | Both judges YES |
|---|---|---|---|---|
| 1 | 12 × 50 | 600 | 591 | 138 |
| 2 | 20 × 60 | 1,200 | 1,193 | 306 |
| 3 | 5 × 60 | 300 | 285 | 70 |
| **Total** | | **2,100** | **2,069** | **514** |

About 1 in 4 passed in bulk, against about 1 in 2 in the small tests: reading 100 at once, the judges reject familiar lines as clichés. One line ("Peel the torn flap, tape the finger, and climb the same afternoon") was removed by hand for pushing training on an injury, and the 13 longest were dropped: 500 lines.

**Clarity** (the owner's examples, "describing that lunge", "the grip holds on a Tuesday", "the number", were removed by every version, but they are written into the judge, so they prove little):

| Clarity judge | Judged | Removed | Kept |
|---|---|---|---|
| v1: strict | 500 | 102 | 398 |
| v2: abstract is fine, nonsense isn't | 500 | 42 | 458 |
| v3: + no social-media words, no two nouns treated as one, no "you never train" | 500 | 65 | 435 |
| v4: + "when in doubt, NO", run on v3's 435 | 435 | 62 | **373** |

**Cost:** about 40 Opus judge runs and 37 Haiku writer runs (plan usage; about $7 at API prices, almost all for the judges).

## Data (`data/`)

- `judged-2069.json`: every line the motivation judges saw.
- `both-motivation-judges-yes-514.json`: the lines both said YES to.
- `clarity-v1-removed.json` … `clarity-v3-removed.json`: what each clarity version removed from the 500, with its reason.
- `clarity-v4-removed-from-v3-kept.json`: what v4 removed from v3's 435.

## Adding more lines later

1. Start a session in the project folder so the three agents load.
2. Give the writers the current `app/src/lib/quotes.json` and the lines the owner removed (`data/removed-by-owner.json`, written by `/deletequote`) so they don't repeat them; run steps 2 to 4 of the method on the new lines only.
3. Show the owner 20 random lines before anything goes in. Append the kept lines to `quotes.json`; `app/test/quote.test.ts` checks they are unique and at most 160 characters.
4. Adding lines changes which line shows on which day.
5. Holiday lines are apart, in `app/src/lib/holiday-quotes.json`, one per holiday: the owner chose them on 2026-12-20 from 60 by one writer, without the judges.
6. Famous quotes end with " - Name". Only add one with a source, as many are misattributed ("It goes, boys" was left out: it may be John Bachar's rather than Lynn Hill's). Sources in `data/cited-quotes.json`.
