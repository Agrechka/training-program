# GetStrong: design

How GetStrong looks and feels, so every new screen fits the ones that exist. Where things are is in `app-map.md`. Global styles are in `app/src/app.css`; each screen's own styles are at the bottom of its `.svelte` file.

## 1. Principles

1. **Minimalist and light.** White page, one dark card on the home page, soft gray fields. Nothing decorative that doesn't help someone train.
2. **Few words.** A label or one short sentence. Explanations sit behind a tap ("i", a card that opens, a "How to"), never in the way.
3. **Details on tap.** A list shows the name and one line; tapping shows the rest in place.
4. **Made for a phone in a gym.** One hand, chalky fingers, a quick glance between sets: big touch targets, the main action at the bottom, results readable at arm's length.
5. **Intuitive without a tutorial.** Familiar patterns (tabs, a bottom bar, cards), the climber's own words (`reference/words.md`), and the same pattern for the same job everywhere.
6. **Calm.** No pop-ups or dialogs from the browser: questions are asked in the page. No badges or labels shouting "new": a pale yellow card or a small red dot is enough.

## 2. Tokens (`app/src/app.css`)

| Token | Value | Used for |
|---|---|---|
| `--bg`, `--card` | `#ffffff` | page and cards |
| `--field` | `#f4f4f6` | buttons, inputs, tags, the current tab |
| `--line` | `#ebebef` | thin lines (the bottom bar's top border) |
| `--text` | `#17181c` | text, primary buttons, the home card |
| `--muted` | `#6c707b` | secondary text (13 px) |
| `--red` `--blue` `--yellow` `--green` `--purple` `--gray` | `#f7c8c8` `#bccdf2` `#f6cf78` `#bde0be` `#d9cbf3` `#e3e4e9` | exercise groups (§4) |
| `--gold` | `#f6cf78` | given fist bumps, the quotation mark of the line of the day, the progress bar |
| `--warn` | `#b93a24` | errors and actions that can't be undone |
| `--radius` | `16px` | cards; buttons and inputs use 12 px, tags 8 px |
| `--shadow` | two soft layers | cards |

Use the tokens: don't add a new colour without a reason the owner agrees to.

## 3. Type and layout

- **Font:** Poppins (from `@fontsource/poppins`), the system font as fallback.
- **Sizes:** body 15 px, line height 1.45; `h1` 22 px semibold; `h2` 16 px semibold; muted text 13 px; tags 12 px. The line of the day is 13 to 18 px, so that its lines are full (`fit-text.ts`). Weights 400, 500 (buttons), 600 (titles, `strong`).
- **Page:** at most 560 px wide, centered, 16 px at the sides, 120 px at the bottom so nothing hides under the bottom bar.
- **Touch targets:** at least 44 × 44 px; wide buttons 52 px high.
- **Safe areas:** the page and the bottom bar respect the iPhone's notch and home bar (`env(safe-area-inset-*)`).

## 4. Components and patterns

| Pattern | How it looks | Where |
|---|---|---|
| Primary action | black button, white text, full width (`button.primary.wide`), one per screen | "Finish week", "Start block", "Save" |
| Other buttons | gray (`--field`), rounded 12 px | "Auto-plan week", choices |
| Link buttons | no background, muted 14 px (`button.link`) | "‹ Back", "+ Add", "Later", "Keep" |
| Icon buttons | 44 px, no background (`button.icon`) | pencil, trophy |
| Card | white, radius 16, soft shadow, 12 px padding (`.card`) | exercises, achievements, Feed |
| Home card | dark (`--text`) with white text, "Trained this week" with the minutes done big, a few coloured words on the pace (`pace.ts`), and 7 little bars, one per day of the week, with the days' letters under them (today in bold); green, yellow when behind | the current week |
| Choice | two to four big buttons, two or three to a row, the chosen one outlined; when a wrong choice matters, none is chosen in advance | Private / Public, bouldering / sport / Mix, "What do you log?", a new block's start (Today / Monday / Other day) |
| Tabs inside a screen | a gray row (a segmented control), the current tab a white raised pill | LogBook, Exercises, Friends |
| Tag | small gray pill (`.tag`) | "Today" |
| Bottom bar | five line icons, no labels, current one on a gray square, a red dot for news | `Nav.svelte` |
| Sticky action at the bottom | `.bottom`, fading into the page | planning the week |
| Info | an "i" that opens a small sheet with ✕ | `BlockGuide.svelte` |
| Asking first | the question appears in the page, with "Yes, …" and "Keep" or "Cancel"; red for what can't be undone (`Danger.svelte`) | deleting, ending, blocking, going public |
| New things | a pale yellow card, not a label | Stokes |
| Empty state | one muted sentence saying what will appear | "No sends logged yet." |
| Saved | a muted "Saved" under the field | Profile |
| Error | `--warn` text with `role="alert"`, and a way to try again | everywhere |
| Loading | a muted "Loading…" | everywhere |
| A week that is over | mine: "Week 1 is over." as the card's headline, the progress kept, "Finish week 1" under the card, then a thin "Past week · 11–17 Dec" line above the days. A friend's: a band in a pale tint of `--warn` with a clock, "Week 1 ended 4 days ago", the dates on the right (`decisions/2026-12-21-overdue-week.md`) | home, a friend's page |
| A day of a week | the weekday, then its date short and muted: "Friday 11 Dec"; "Today" only in a running week | home, a friend's page |
| A date | "14 Dec", with the year only in another year ("3 Nov 2025"); never in numbers (12/14/2026 reads differently by country). In a sentence the month is whole: "Monday 21 December". `dateWords` in `app/src/lib/dates.ts` | Feed, Stokes, reports, last log |

**Exercise colours** follow the exercise's group (`groupOf` in `coach-core/src/order.ts`, colours in `app/src/lib/look.ts`): climbing red, fingers and pull blue, core, push and legs yellow, mobility green, cardio purple. Nobody picks a colour. With body parts from several groups, the first in that order counts. Without a body part, an exercise someone made is gray, except climbing sessions and hangs: their type says it. The `color` column in `exercise_library` is no longer used.

**Icons.** Interface icons are lines on a 24 × 24 grid, stroke 2, from Tabler, in `app/src/lib/icons.ts`; the climbing figures are our own. The fist bump and comment icons are our own solid drawings, made for small sizes: gray, and gold once given. Don't add an icon whose licence asks for a visible credit.

**Pictures.** People have a round picture: a drawn character (`avatar-art.ts`, our own drawings) or their photo. A tap on a big picture shows it full screen with the mantra.

**Adding a picture from the computer** (report screenshots): the "+ Add" tile also takes a paste (Cmd/Ctrl+V anywhere on the page) or a file dropped anywhere on the page. Next to the tile, a muted line "or paste one (⌘V), or drag it here" (Ctrl+V off Apple), on computers only (`pointer: fine`): on a phone the picker already opens the screenshots. While a file is dragged over the page, the tile gets a black outline and says "Drop here". The new thumbnail appearing is the feedback (no toast); a muted 13 px line under the thumbnails says "Up to 3 screenshots." or "Only pictures." In a text field, pasted text stays text even when the clipboard also holds a picture.

**Moving a card**: press its grip (six dots, on the right) and drag; a black line shows where it goes, and the name floats above the finger. Meanwhile 7 day squares (letter, the day's time or "Rest") sit at the bottom in a white sheet: the one under the finger turns black. Tapping the grip opens the same sheet ("Move Running to"), with "Not planned"; a tap elsewhere or Escape closes it. A finger elsewhere on the card scrolls the page. The page never scrolls by itself during a drag; after a move to a square it brings the card into view and outlines it for a moment.

**Undo** (after moving a card or "Auto-plan week"): a small dark pill above the tab bar, "Moved to Saturday" and "Undo" in bold white, for 6 s. Only for changes that are quick to make by mistake; what can't be undone asks first (above).

**No Save button where something is filled in** (an exercise's numbers, note, day): it saves itself a moment after the last change, and when the card closes, with a small grey "Saved".

**A short explanation of a choice** (what the tapped RPE means): one line without a box and without repeating the choice, under a thin line with a short black mark under the number tapped, in 70 % black, shrunk down to 10.5 px to stay on one line (`app/src/lib/fit-line.ts`).

**Numbers of an exercise.** Always `SetFields.svelte`. The usual case first (one line for every set); rest, "Different for each set", "Different for each side" and "1× a week" are small links that open on a tap. A dotted underline under a unit means a tap changes it.

**Words.** Sentence case, no full stop on buttons, the climber's words (send, project, RPE, deload). Name things the same everywhere (`reference/words.md`). No exclamation marks in the interface.

## 5. Don't

- Browser dialogs (`alert`, `confirm`, `prompt`).
- A second primary button on the same screen.
- Text explaining something a tap could show.
- New colours, fonts, shadows or radii outside the tokens.
- Italic body text (hard to read on a phone).
- Mentioning an outside coach or coaching brand, anywhere.

## 6. How design changes are made

1. Read `app-map.md` to find the screen, its file, and the shared parts it uses (a change to a shared part changes every screen in its row).
2. Take a phone-sized screenshot of the screen as it is (`app-map.md` §4).
3. For anything visible, show the owner **2 or 3 options side by side** as screenshots, made by injecting CSS on the running app, before changing the code. Say which you recommend and why.
4. Change the code with the tokens and patterns above; keep the words few.
5. Check it: the type check, the click-through tests (`npx playwright test`), and a screenshot of the result for the owner.
6. Update `app-map.md` if a route, a screen or a shared part changed, and this file if a pattern changed.
