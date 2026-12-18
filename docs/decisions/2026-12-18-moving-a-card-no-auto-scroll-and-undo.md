---
date: 2026-12-18T12:00
status: accepted
superseded_by:
affects: [app/src/screens/Week.svelte, e2e/plan.spec.ts, docs/design.md]
---
# Moving a card: the page never scrolls by itself; it then shows the card, with a small Undo

## Context
On My week, a card is dragged by its grip to a place in a day, or onto one of the 7 day squares at the bottom. The owner found it annoying (2026-12-18) that the page scrolled down while she was taking a card to a square. Cause, in `Week.svelte`: every 16 ms during a drag, the page scrolled 10 px (about 600 px a second, at once) when the finger was in the 80 px at the top of the screen or the 50 px just above the squares. Every trip to a square crosses that band. The grip has `touch-action: none`, so the finger itself never scrolls the page during a drag: only this timer did.

## Decision (the owner chose, 2026-12-18, on the designer's advice)
- No automatic scrolling during a drag. A day off screen is reached with its square; a precise place in it with a short drag after.
- After a move to a square (dragged or tapped), the page brings the card into view if it isn't, and outlines it for 1.2 s.
- After a move or "Auto-plan week", a small dark pill above the tab bar says "Moved to Saturday" (or "Moved", "Week planned") with "Undo", for 6 s. Undo puts back every card the change moved, and shows the card. It isn't offered for a failed save, and it's hidden while another card moves.

## Alternatives
- Scroll only at the top, after the finger rests there 400 ms: keeps reaching an earlier day, but is lopsided and adds timing code.
- Both ends, after a 450 ms rest, with a gap above the squares: keeps everything, but a slow finger can still set it off; least predictable.
- Asking before a move: slower for the common case; Undo is lighter.

## Steps
1. `e2e/plan.spec.ts` ("by hand…"): a finger just above the squares for 400 ms leaves the page where it was; after the drop, the card is in view on its day; Undo puts it back.

## Consequences
- Dropping at an exact place in a far day takes two steps. If that is missed, the second alternative is the fallback, tuned on a phone.
- Undo is in memory only: leaving My week ends it. It saves like any move (`savePlan`), offline too.
