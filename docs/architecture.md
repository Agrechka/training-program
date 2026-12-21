# GetStrong: architecture

The design that changes are checked against. A change to a component's job, to who may call whom, to an invariant or to the data owned needs a decision file in `docs/decisions/`, and this file is updated in the same commit. Screens and how to reach them are in `app-map.md`; the look is in `design.md`.

## 1. Responsibility

A climbing training tracker for a professional climber and invited friends, on phone and computer: training programs made of blocks (phases), weekly plans, logging (also offline), next-week suggestions, a LogBook, an exercise library, friends with a Feed, fist bumps and comments.

It is **not** a medical tool and asks for no medical information. It has no payments: donations go to an outside page and unlock nothing. Coaching advice comes from our own rules (`coach-core`), never from an outside coach or brand.

## 2. Components

```mermaid
flowchart LR
  subgraph phone [Phone or browser]
    screens[app/src/screens<br/>Svelte 5 screens] --> lib[app/src/lib<br/>data access, state]
    screens --> core[coach-core<br/>coaching rules, pure]
    lib --> core
    lib --> outbox[outbox.ts<br/>logs saved on the phone first]
    sw[public/sw.js<br/>app shell cache]
  end
  subgraph supa [Supabase project GetStrong]
    db[(Postgres<br/>supabase/migrations<br/>RLS + can_view)]
    auth[Auth: email code<br/>before_user_created_hook]
    storage[Storage buckets<br/>profile-photos, report-screenshots,<br/>exercise images]
    fn[Edge functions<br/>send-message, send-invite]
  end
  lib --> db
  lib --> auth
  lib --> storage
  lib --> fn
  outbox --> db
  fn --> brevo[Brevo email]
  auth --> brevo
  gh[GitHub Actions<br/>npm test + build] --> pages[GitHub Pages<br/>getstrong.now]
```

| Component | Its one job | May call | Must not |
|---|---|---|---|
| `coach-core/src/` | Coaching logic: recommended exercises (`catalog.ts`), ready-made blocks (`protocol.ts`), "i" texts (`guide.ts`), every coaching number (`limits.ts`), next week's targets (`suggest.ts`), durations (`duration.ts`), swaps (`swap.ts`), list order and groups (`order.ts`), deload (`deload.ts`), dates (`timeline.ts`), review stats (`stats.ts`), AI target checks (`validate.ts`) | nothing outside itself | touch the network, the database, the DOM or Svelte. Pure functions only, tested in `coach-core/test/` |
| `app/src/lib/` | Data access and shared state: `data.svelte.ts` (training: programs, blocks, weeks, logs), `social.ts`, `friends.svelte.ts`, `news.svelte.ts` (Stokes and the red dot), `bumps.ts`, `library.ts`, `logbook.ts`, `pictures.svelte.ts`, `reports.ts`, `account.ts` (download and delete), `excel.ts`, `outbox.ts`, `quote.ts`, `version.ts`, `look.ts` and `icons.ts` (exercise colour and icon) | Supabase, `coach-core` | import a screen |
| `app/src/screens/` | One file per screen or part of a screen (`app-map.md`) | `lib`, `coach-core`, other screen parts | call Supabase directly: go through `lib` |
| `app/src/App.svelte` | The router: `#/…` routes to screens, login and the name question | screens | hold logic beyond routing |
| `app/public/sw.js` | Caches the app shell so the installed app opens without signal | the same origin only | cache API calls or data |
| `supabase/migrations/` | The database: tables, views, functions, row-level security, buckets | — | be edited once live (add a new migration) |
| `supabase/functions/` | Server-side jobs that need a secret: `send-message` (feedback emailed to the owner), `send-invite` (invitation emails, server key only) | Brevo, the database | expose a secret to the app |
| `supabase/tests/` | Database tests, mostly who can see what | — | — |
| `e2e/` | Click-through tests on a phone-sized browser; `demo.mts` opens a demo with made-up people | the local stack | run against the live project |
| `.claude/skills/invitefriend/` | `/invitefriend <email>`: adds the address to `allowed_emails` and sends the invitation | the live project, with the owner's yes | — |
| `.claude/skills/fixreports/` | `/fixreports`: reads new problem reports; `report-judge` decides which are worth fixing; fixes them test-first in `fix/<id8>` branches; `fix-review-code`, `fix-review-eng` and `fix-review-product` review in rounds until they approve; opens pull requests; drafts replies (`decisions/2026-12-17-fixing-reported-problems.md`) | the live project, read-only; GitHub | write to the live database, push `main`, merge, or copy a report's text or the reporter's details into the repository |
| `scripts/risk.mjs` | Says whether a branch may merge alone (`green`) or waits for the owner, from the changed files only | git | be run from the branch it judges (use `main`'s copy) |
| `.github/workflows/` | `deploy.yml`, on every push to `main`: `npm test`, build, publish to GitHub Pages. `checks.yml`, on every pull request: unit tests, type check, build, then database and click-through tests on an empty local Supabase | — | touch the live project or need a secret in `checks.yml` |

## 3. Data flow

**Logging a session (works offline).**

```text
input: a tap on an exercise card (done, values, RPE, note, flexibility)
1. ItemCard.svelte calls data.svelte.ts
2. outbox.ts saves the log on the phone (IndexedDB) first
3. if there is a connection: upsert into logs on week_item_id (unique, so resending is safe)
   else: keep it; the home page shows "n logs waiting to sync" and retries
4. the week is cached on the phone; offline, the home page shows "Offline: last saved copy"
5. "Finish week" is refused until every waiting log is sent
```

**Finishing a week.** Home → "Finish week" → `#/review`: `stats.ts` sums the week, `suggest.ts` proposes next week's target for each exercise within `limits.ts` (not adaptive: from what was done, `decisions/2026-12-21-coach-off-starts-from-what-was-done.md`; adaptive: first the sets against the plan, then the RPE, for hangs and weighted pull-ups against the block's aim: `decisions/2026-12-19-aim-per-block-and-missed-sets.md`), the person adjusts, then `start_next_week()` creates the next week's `week_items`. Every week is 7 days on a fixed rhythm: week n's day 1 is `programs.week_one` (null: `start_date`) + 7 × (n − 1) (`weekStart` and `stateOf` in `app/src/lib/pace.ts`; `decisions/2026-12-18-weeks-of-seven-days.md`). Before its 7 days are over, a week is finished only when everything is logged; then the next week shows at once and can be planned, not ticked, until its day 1 (`stateOf` = `waiting`, `ItemCard` `closed`). A week can be finished until its day 14; after that the person is inactive and home offers to restart the block from week 1, on its weekday nearest today (`restartBlock`, `sameWeekdayNear`: the old block ends, a new one with the same exercises and targets). After the last training week, `start_deload()` starts the deload week (`coach-core/src/deload.ts`); finishing it (`finish_block()`) leads to choosing the next block.

**A new block.** Program card → choose a phase → `#/editor/<phase>`: start from the ready-made block (`protocol.ts`, by phase, climbing style and climbing days per week), from the last block, or empty → "Start block" calls `create_program()`. When the last week of the block before it started less than 14 days ago, the new block keeps the rhythm: it starts 7 days after that week did, and its date can't be changed (`rhythmStart`). Otherwise the Editor suggests the first Monday from today, with "Today" and "Other day" as choices, since that weekday becomes the rhythm (`decisions/2026-12-18-start-on-a-monday.md`).

**Logging in.** Email → Supabase Auth sends a 6-digit code (template `supabase/templates/code.html`, through Brevo). `before_user_created_hook` refuses addresses not in `allowed_emails`. `handle_new_user` creates the profile; the founder sends a friend request (`founder_befriend`).

**Who sees what.** Every table has row-level security. Whether one person may see another's training is decided in one place, `can_view()`: friends, or a public profile, and never between people who blocked each other. Pictures follow `pictures()`: the drawn character for everyone, the photo only for whoever can see the profile. Finding people goes through `find_people()` (security definer): names only, public profiles listed A–Z, private ones only by the first letters of their name or a whole email address, never anyone blocked either way.

**Publishing.** Database first (`npx supabase db push`), then `git push origin main` → GitHub Actions tests and builds → GitHub Pages. Each build has its own script name; `version.ts` notices a newer one and `Update.svelte` offers to reload.

## 4. Data owned

Tables (all in `public`, all with row-level security): `profiles`, `cycles` (training programs), `programs` (blocks), `plan_blocks`, `week_items`, `logs`, `week_reviews`, `pauses`, `exercises`, `exercise_library`, `achievements`, `friendships`, `user_blocks`, `fist_bumps`, `comments`, `stokes_seen`, `messages`, `problem_reports`, `allowed_emails`, `founder`, `not_counted` (the owner's other accounts, left out of her Numbers; no access through the app), `taps` (taps on chosen buttons and screens opened: insert-only for the person, read by nobody through the app; `app/src/lib/taps.ts`, `decisions/2026-12-18-count-taps.md`). View: `feed`. Buckets: `profile-photos` (private), `report-screenshots` (private), exercise images. Names in the app vs the code: `reference/words.md`.

An exercise is done 1 to 35 times a week (`exercises.sessions_per_week`, up to 5 a day; `LIMITS.maxTimesAWeek`, the same check in the database); each time is a `week_items` row with its own `session_no`.

`week_items.day` and `day_order` are the week's plan: the day (1 = Monday) and the place in it, set by "Auto-plan week" (`coach-core/src/autoplan.ts`) or by dragging, copied to the next week.

The app keeps on the phone: the waiting logs (IndexedDB), the last copy of the week, and small choices in `localStorage` (`getstrong:*` keys, like "Later" on the name question).

## 5. Invariants

1. **Privacy is decided in the database**, in `can_view()` and row-level security, never only in the app. A new table gets policies in the same migration, and a database test. Its rights are written out too (`revoke all … from anon, authenticated`, then `grant` only what the app needs, by column where it can): the live project gives a new table no rights, while the local stack gives it all of them, so a table that works in every local test can refuse the app live (`findings/2026-12-18-live-tables-get-no-rights.md`).
2. **Every coaching number lives in `coach-core/src/limits.ts`.** The rules engine, the review and any future AI check read from there.
3. **`coach-core` is pure**: no network, no database, no screen.
4. **A live migration is never edited**: add a new one. Live data is backed up first when an update removes or rewrites anything.
5. **Updates keep working with the old app** for the few minutes between the database push and the new app going live, when possible.
6. **No secret in the repository or the app.** Server-only keys live in Supabase secrets, entered by the owner.
7. **Every block ends with a deload week that starts the same** (`deload.ts`); it can be changed in that week, like any week (owner, 2026-12-18). `programs.weeks` counts training weeks only.
8. **Blocks can repeat a phase or go forward, never back.** A custom block (`theme = 'custom'`, named in `programs.name`) fits anywhere and doesn't count in that order (`lastPhase()`; `decisions/2026-12-18-custom-block.md`). The same exercise = same `movement_key` + `type` + `grip`. The type is a hidden label, set once (`typeFor`). What an exercise tracks is `exercise_library.tracks` (null: worked out by `tracksOf`), read through `tracksFor` in `coach-core/src/tracks.ts`. Changing it never rewrites a log. Sets that differ are a list on the same row, checked by `valid_sets()` (`decisions/2026-12-17-track-numbers-instead-of-type.md`). Left and right are in that list too, each set with its `side`; `each_side` on the plan and the log says the numbers are per side (`decisions/2026-12-18-left-and-right.md`).
9. **Negative weight is never suggested**, unless the person's own weight is already below 0: if a hang is too hard, the hold gets bigger. People can enter it themselves (a pulley).
10. **Logs can be sent twice safely** (`logs.week_item_id` is unique).
11. **Every week is 7 days**, on a fixed rhythm from week 1, whatever weekday that is (owner, 2026-12-18). `week_reviews.accepted_at` says when a week was finished, not when the next one starts.

## 6. Exercises

Recommended exercises (`catalog.ts`, the GetStrong tab) are the same for everyone and can't be edited. "My exercises" holds what someone made or copied, and the recommended ones they chose to keep (`saved`). Blocks also create rows in `exercise_library`; `inMyList()` leaves those out. Community shows what friends and public climbers made, without the recommended ones.

`protocol.ts` decides which exercises blocks draw (the slots), and what each can be swapped for (`SWAPS`, which can hold more than blocks draw). Exercises people make swap by body part (`swap.ts`). The form doesn't ask which phases they suit: the block decides. Older ones and copies may still have phase tags.

Lists follow `order.ts`: climbing, what the block is for (its phase tag on finger, pulling or power work), other such work, core, antagonists, legs, mobility, cardio. It's worked out from the tags when shown, not stored. It isn't the order to train in: hangs still come first when fresh. The same groups give each exercise its colour (`design.md`).

## 7. Extension points

- **A recommended exercise:** only with a source actually read for how to do it, sets and rest (listed in the private notes), and the owner's yes before it goes live. Add it to `catalog.ts`, its timing to `duration.ts`, and to a slot or `SWAPS` in `protocol.ts` if blocks should draw it. Ask the `coach` agent.
- **A coaching number or rule:** `limits.ts` or `suggest.ts`, with a test in `coach-core/test/`. Ask the `coach` agent.
- **A screen or route:** a file in `app/src/screens/`, a branch in `App.svelte`, a row in `app-map.md`, a click-through test in `e2e/`. Ask the `designer` agent.
- **A table, column or database function:** a new migration in `supabase/migrations/` (timestamped name), row-level security in the same file, a test in `supabase/tests/`. Ask the `architect` agent.
- **A server job that needs a secret:** a new folder in `supabase/functions/`; secrets set by the owner on Supabase.

## 8. Not decided

- How sign-up opens to everyone: open sign-up or a waiting list; bot protection (`status.md`, "Before opening to everyone").
- The AI weekly review: where the API key lives, the limit on use, what it may read (`status.md`, "Next features").
- Phone notifications when the app is closed.
- Moving Supabase to a paid plan (daily backups, no pausing).

The original design and its decisions (D1, D4, D8, D14… quoted in code comments) are in the owner's private design document (`CLAUDE.local.md`). Where it differs from the code or these docs, the code and these docs win.
