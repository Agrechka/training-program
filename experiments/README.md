# Experiments

Measurements, trials and one-off pipelines: anything run to find something out, rather than code the app uses.

- One folder per experiment: `YYYY-MM-DD-<topic>/`, dated the day it started.
- Each has a `README.md`: the question, the method (enough to run it again), the results with numbers, and where the outcome went (a file in the app, a finding, a decision).
- Scripts read and write inside their own folder. Big or temporary outputs are ignored by git with a `.gitignore` in the folder; keep the small data needed to understand or redo the result in `data/`.
- No personal data: no emails, names of real users or live data. The repository is public.
- What the experiment found goes in `docs/findings/`, and anything built from it in `docs/status.md`.

| Folder | Question | Outcome |
|---|---|---|
| `2026-12-16-line-of-the-day/` | Can agents write and judge a year of motivational lines? | 373 lines in `app/src/lib/quotes.json`; `docs/findings/2026-12-16-line-of-the-day-judging.md` |
| `2026-12-17-tracked-numbers-instead-of-type/` | Can people tick the numbers to track, instead of choosing a type? | Yes, if climbing becomes a tag; `docs/findings/2026-12-17-exercise-type-is-redundant.md` |
