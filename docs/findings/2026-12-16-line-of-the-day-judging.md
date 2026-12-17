---
date: 2026-12-17
status: current
superseded_by:
evidence: experiments/2026-12-16-line-of-the-day/
---
# Agent judges keep about 1 line in 7, and need a separate clarity check

## Question

How many lines written by a cheap model survive judges strict enough for the home page, and what do the judges miss?

## Method

Haiku writers, two independent Opus "committed climber" judges (both must say YES), then an Opus clarity judge refined four times by the owner. Full method and data: `experiments/2026-12-16-line-of-the-day/README.md`.

## Result

- Writer models, 20 lines each, both judges YES: Fable 10, Sonnet 9, Haiku 9, Opus 8.
- In bulk: 2,069 different lines judged, 514 passed both motivation judges (25 %), against about 45 % in small tests of 20.
- The motivation judges passed lines that don't make sense ("Most people spend years describing that lunge"). A clarity judge removed between 42 and 102 of 500 depending on its wording; the final two-run filter kept 373 of 500.
- Overall: 373 of 2,100 written lines kept (18 %).

## Meaning

- A cheap writer is enough; the cost is in judging.
- A judge asked "does it motivate?" doesn't check sense: clarity needs its own judge.
- The clarity judge's strictness swings widely with its wording; the owner's examples written into it are always caught, so judge it on lines it hasn't been shown, and read random samples before anything goes live.
