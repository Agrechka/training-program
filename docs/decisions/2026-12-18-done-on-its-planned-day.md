---
date: 2026-12-18T15:00
status: accepted
superseded_by:
affects: [app/src/lib/pace.ts, app/src/screens/ItemCard.svelte, app/src/screens/Week.svelte, e2e/planned-day.spec.ts]
---
# What is done is logged on the day it's planned for, and a later day can't be done yet

## Context
Problem report e3bbf859: on My week, a day showed only "Rest", but the LogBook calendar showed an exercise done on that day. The calendar puts a log on `logs.logged_at`, which was the day the circle was tapped (or the "Day" picked under "Numbers & note"). The planned day is `week_items.day` (1 = Monday), and dragging a card only changed that. So ticking an exercise on another day than its planned one, or moving it after ticking it, put the two out of step.

The report judge called it a wish and suggested declining it: the plan is the intention and the log the fact. The owner disagreed (2026-12-18): someone who places a done exercise on a day means it was done that day. The calendar should follow the week plan.

## Decision (the owner chose, 2026-12-18)
- **Done is logged on the planned day.** Weeks are 7 days on a fixed rhythm (`decisions/2026-12-18-weeks-of-seven-days.md`, built first for this), so a planned weekday is one date: that weekday in the 7 days from the week's day 1 (`dateOfDay` in `app/src/lib/pace.ts`). A late week (days 8–14) still logs Thursday's run on its own Thursday. Once done, a log keeps its date when its RPE, numbers or note change: only a move changes it. A "Not planned" one is logged as before (today, or the day picked).
- **A later day can't be done yet.** Tapping the circle, or an RPE, on a card planned for a later day logs nothing and says "Not yet: planned for Saturday" under it, like "Adaptive exercises require an RPE". Before the week has started, nothing can be ticked at all (the weeks decision). A card already done before this rule on a later day stays editable and keeps its date. The check is made at the tap, so a page left open past midnight follows the new day.
- **Moving a done card moves its date** (`Week.svelte`, `save`): after the plan is saved, its log gets the new day's date. Undo puts it back the same way. To a later day it doesn't move: "Not yet: Friday hasn’t come" shows above the tab bar for 4 s. To "Not planned", it keeps its date. Only a move someone makes: Auto-plan places a done card on its own day and never changes its date. One done outside the week's 7 days (in its late days, or before it by the old app) has no day in the plan with its date, so Auto-plan leaves it under "Not planned" (owner, 2026-12-18): the plan and the LogBook never disagree (review, 2026-12-18: in a late week it would have moved today's run a week back, and a log from before the week blocked the whole plan).
- **No "Day" field on a planned card**: the plan gives the day. "Not planned" ones keep it. Its earliest day is the week's first (the owner, 2026-12-18: an exercise of this week can't be done in a past week); one typed in earlier says "Pick a day from Monday 14 December" and isn't saved. An exercise of this week is done in this week; a date logged before by the old app stays, and can still be edited.
- **Skips are unchanged**: they aren't on the calendar.
- **Nothing in the database changes.** Logs made before keep their date until their card is moved; nothing is rewritten.

## Alternatives
- **Decline** (the judge's advice): the plan and the log stay separate; the "Day" field fixes a date. Rejected by the owner: the calendar didn't match what the person had arranged.
- **The calendar reads the planned day** instead of `logged_at`: no write on a move. Rejected: `logged_at` is also used by the last log ("Last log 17 Dec"), friends' feed and the Excel export, which would then disagree with the calendar.
- **Rewrite every live log to its planned day** once: would change recorded data without asking; not needed for the rule to hold from now on.
- **A done card can't move** until its tick is cleared: simpler, but the owner wanted the date to follow.
- **Without fixed weeks** (the first version of this fix): a week past 7 days or started at the weekend made a weekday ambiguous, which needed exceptions that reviewers kept finding holes in. The owner chose fixed 7-day weeks first (2026-12-18).
