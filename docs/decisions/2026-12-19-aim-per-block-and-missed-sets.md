---
date: 2026-12-19T00:40
status: proposed
superseded_by:
affects: [coach-core/src/aim.ts, coach-core/src/limits.ts, coach-core/src/suggest.ts, coach-core/src/catalog.ts, coach-core/src/guide.ts, app/src/screens/Aim.svelte]
---
# The RPE to aim for in hangs and weighted pull-ups comes from the block, and missed sets are judged one by one

## Context

Each recommended exercise had one RPE in its text, the same in every block: "RPE 8" on max hangs, where the owner aims for 9–10 in Strength. The rules added weight only up to RPE 8 there, and took 2 kg off after RPE 10 twice running, so training as intended never moved forward. Sets with different weights were not judged at all ("your sets differed: hold"), while one rep short in one set took 2 kg off. A shorter 7 s hang wasn't seen as a miss.

## Decision

The owner (2026-12-19) asked for an aim per block, a rule that uses the weight of the sets that worked, and −2 kg from the lightest weight only when no set worked. The numbers for the other blocks were proposed to her.

- **Aim:** General 7, Strength 9–10, Power, Power endurance and Performance 8, custom blocks 7 (`AIM`). For max hangs, repeaters, weighted pull-ups and hangs people make. One line, "Aim: RPE 9–10", above the exercise's text; in Strength, hangs add "New to hanging? Stay at 7–8 and keep the weight." Not shown in the deload week. The other exercises keep the RPE in their text.
- **Their steps in Strength** (`HIGH_AIM`): up to RPE 7 +2 kg, 8–9 +1 kg, 10 hold. RPE 10 twice running takes nothing off there, since 10 is within the aim. Other blocks and exercises keep their table.
- **Sets against the plan**, before the RPE:
  - Every set reached its reps or time, and the weight: the RPE decides, from the lightest weight used.
  - Some did: the heaviest weight whose reps or time were reached, never above the plan. Planned 4×3 at 20, done 2 reps at 20 and 18, then 3 at 16: 16. Also when a set was left out.
  - None did: the block's step back (−2 kg in Strength), from the lightest weight used.
- Numbers left as planned count as done: the plan is what's filled in, so someone who doesn't correct them is judged by the RPE.
- Left and right: the same rule over the sets of both sides. Sets on different edges still hold. A plan with different sets still stays as it is.

## Alternatives

- **Change only the text:** the rules would then never add weight at the RPE the app asks for.
- **RPE only, no missed sets:** a low RPE could add weight to sets that weren't finished.
- **The lightest weight that worked:** too careful when the reps were also done at a heavier one (the owner, 2026-12-19).
- **Any missed set takes 2 kg off:** too much for one rep.

## Consequences

- No database change: the recommended texts are read from the app, not from what is saved with the exercise.
- Beginners in a Strength block also see 9–10; the line next to it is the only brake.
- A plan that drops the weight on purpose (20, 18, 18, 16) still can't be adaptive.
