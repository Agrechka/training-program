# Typed numbers are a draft until the exercise is logged

**Status:** accepted (owner, 2026-12-21)

## Context
Since `2026-12-17` there is no Save button: what is typed saves itself. On an exercise not logged yet, saving the numbers logged it as done, because a log is either done or skipped and has no "in progress". A report (f6dc4692) found that confusing: numbers typed before training counted as done. The owner asked why saving a number has to log the exercise.

## Decision
On an exercise not logged yet, numbers, a note, a flexibility or a day are a **draft kept on this phone** (`localStorage`, `app/src/lib/drafts.ts`), not a log. The card says "Not logged yet". The circle (open or closed) or an RPE logs the exercise with the draft's numbers; Skip drops the draft. Once logged, changes save to the log as before.

## Alternatives
- **A database "in progress" state:** would follow the person to another device, but needs a migration and care for the app already open on phones (it would read the new state as done or skipped). Two to three times the work. Not now.
- **Keep logging, but say so on the card:** rejected by the owner.

## Consequences
- A draft typed on the phone doesn't show on the computer, and is lost if the browser's storage is cleared.
- Nothing typed counts in the week's time, the Feed or the review until it's logged.
