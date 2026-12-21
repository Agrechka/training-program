# Coach off: next week starts from what was done

**Status:** accepted (owner, 2026-12-21)

## Context
An exercise that isn't adaptive (`coach_enabled` false, "coach off" in `suggest.ts`) copied this week's target into next week, whatever was logged. Someone who did 4 sets instead of 3, or ran 40 minutes instead of 30, had to type the new numbers again in the review or in Edit week.

## Decision
With the coach off, next week's target starts from the latest session done this week: each number typed in replaces the target's; a number not typed in was done as targeted and stays. Nothing done this week (skipped, not logged): the same target. Adaptive exercises are unchanged: they keep the rules of `suggest.ts`.

- Several sessions in a week: the latest done counts, as the latest one decides the edge for adaptive hangs.
- What was done set by set (`by_set`) becomes the plan set by set, as it was done; sets done evenly make an even plan, also after uneven ones. A session where one side did fewer sets plans it as done.
- Max sets: only the weight, the edge and the sides carry over; what each set reached is the test's result, not next week's plan (reviews, 2026-12-21).
- The review shows the reason "coach off: as done last week" when a number changed, "coach off" when it didn't; the target can still be edited there.
- Not copied, after the `coach` agent's review: a session done on one side only (the plan keeps both sides); a number the plan doesn't have (a field the exercise doesn't track); a weight below zero, unless the plan already had one (invariant 9: a hang that is too hard needs a bigger hold, not a pulley as a habit).
- A target changed in Edit week after the session was logged gives way to what was done.
- A new block still starts from the last training week's targets, not from what was done in it, as before.

## Alternatives
- **The best session of the week:** rejected for now: "what was done" reads as the last time, and the best one can be set by hand in the review.
- **Only when an RPE was given:** rejected: a coach-off exercise doesn't need an RPE (2026-12-17).
