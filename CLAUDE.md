# GetStrong

A climbing training tracker for phone and computer, built by and for a professional climber and friends. It replaces a Google Sheet.

- **Live:** https://getstrong.now (GitHub Pages; the old address, agrechka.github.io/training-program, forwards there) with a Supabase project called GetStrong.
- **What's done, what's missing, what's next:** `TODOS.md`. Read it first and keep it up to date.
- **Private notes** (design documents, backups, account details): `CLAUDE.local.md`, on the owner's Mac only.

The owner is not a programmer. Explain in plain words, say what was and wasn't tested, and show screenshots of changes.

## Rules

- **This repository is public.** No emails, names of users, keys or backups in files or commits. One exception: the public contact address on our own domain (`app/src/lib/contact.ts`).
- **Never mention an outside coach or coaching brand** in the app, prompts, texts or code. Principles are in our own words.
- **Ask before changing the live database or pushing to `main`.** Pushing publishes the app. A yes covers only what the question named.
- **Back up the live data first** if an update removes or rewrites anything.
- Never change a migration that is already live: add a new one.
- Secrets (email key, Supabase token, API keys) are entered by the owner, never pasted in chat.
- No hangs with negative weight: if it's too hard, the hold should be bigger.
- Max hangs have about 3 minutes' rest after every hang. 7 s on with short rests is repeaters, a different exercise.
- Easy climbing belongs only in General fitness and the deload week. Other training weeks use limit or project sessions.
- Every block ends with one deload week, always the same and not configurable (`coach-core/src/deload.ts`). `programs.weeks` counts training weeks: the deload is week `weeks + 1`.
- Style: minimalist, light, few words, details on tap.

## Words

| In the app | In the code |
|---|---|
| Training program (name, final goal, bouldering / sport / Mix) | table `cycles` |
| Block (General fitness, Strength, Power, Power endurance, Performance) | table `programs` |
| An exercise on a given week | `week_items` |
| Mix | `climbing = 'both'` |
| Feed: what friends logged | view `feed`, function `activity()` |
| Stokes: fist bumps and comments I got | `fist_bumps`, `comments`, function `stokes()` |
| Share your thoughts (emailed to the owner) | table `messages`, server function `supabase/functions/send-message` |
| Invitations sent by `/invitefriend` | table `allowed_emails`, server function `supabase/functions/send-invite` (only the server key may call it) |
| Report a problem / Reported problems (only the founder) | table `problem_reports`, bucket `report-screenshots`, `app/src/lib/reports.ts` |
| Profile picture: a drawn character or an own photo | `profiles.avatar`, `profiles.photo_path`, bucket `profile-photos`, function `pictures()`, `app/src/lib/avatar.ts` |
| Line of the day under "Welcome back" | `app/src/lib/quotes.json` (373 lines), `app/src/lib/quote.ts`; written and judged by `.claude/agents/motivational-writer.md`, `motivational-judge.md` and `motivational-clarity-judge.md` |
| The account that sends every new person a friend request | table `founder` (set by hand, see `supabase/README.md`) |

**Exercises:** recommended ones (`catalog.ts`, the GetStrong tab) are the same for everyone and can't be edited. "My exercises" holds what someone made or copied, and the recommended ones they chose to keep (`saved`). Blocks also create rows in `exercise_library`; `inMyList()` leaves those out. Community shows what friends and public climbers made, without the recommended ones.

Adding a recommended exercise: only with a source you actually read for how to do it, sets and rest (list in the private notes), and the owner's yes before it goes live. `protocol.ts` decides which ones blocks draw (the slots), and what each can be swapped for (`SWAPS`, which can hold more than blocks draw). Exercises people make swap by body part (`swap.ts`). The form doesn't ask which phases they suit: the block decides. Older ones and copies may still have phase tags.

Lists follow `order.ts`: climbing, what the block is for (its phase tag on finger, pulling or power work), other such work, core, antagonists, legs, mobility, cardio. It's worked out from the tags when shown, not stored. It isn't the order to train in: hangs still come first when fresh.

**Colours** follow the same groups (`groupOf` in `order.ts`, colours in `app/src/lib/look.ts`): climbing red, fingers and pull blue, core, push and legs yellow, mobility green, cardio purple. Nobody picks one. With body parts from several groups, the first in that order counts. Without a body part, an exercise someone made is gray, except climbing sessions and hangs: their type says it. The `color` column in `exercise_library` is no longer used.

**Fist bump and comment icons** (`icons.ts`) are our own solid drawings, made for small sizes: gray, and gold once given. Other interface icons are lines from Tabler. Don't add an icon whose licence asks for a visible credit.

Deleting a comment asks first, in the page. New things in Stokes have a pale yellow card, not a label.

Blocks can repeat a phase or go forward, never back. The same exercise = same `movement_key` + `type` + `grip`.

## Where things are

| Path | What |
|---|---|
| `coach-core/src/` | Coaching logic without any screen: `catalog.ts` (recommended exercises), `protocol.ts` (ready-made blocks), `guide.ts` (the "i" texts), `limits.ts` (every coaching number), `suggest.ts` (next week's targets), `duration.ts` (how long it takes: a new recommended exercise needs its timing there) |
| `app/src/screens/` | One file per screen or part of one (Svelte 5) |
| `app/src/lib/` | Data access: `data.svelte.ts` (training), `social.ts`, `friends.svelte.ts`, `news.svelte.ts` (the Stokes tab and its red dot), `bumps.ts` (fist bumps), `library.ts`, `logbook.ts`, `excel.ts`, `account.ts`, `outbox.ts` (logging offline) |
| `supabase/migrations/` | The database, in order. Privacy is decided here, in `can_view()` |
| `supabase/tests/` | Database tests, mostly who can see what |
| `e2e/` | Tests that click through the app; `demo.mts` opens a demo |
| `.claude/skills/invitefriend/` | `/invitefriend <email>` |

## Commands

Needs Docker for the local database. Add `</dev/null` to `supabase` and `psql` commands: they can wait for input.

```sh
npx supabase start            # local database
npm run dev -w app -- --host 127.0.0.1 --port 5173 --strictPort
npm run demo                  # a phone-sized window with made-up people (needs both of the above)
npx supabase functions serve --env-file supabase/functions/test.env   # server functions; emails go to a fake Brevo (e2e/fake-brevo.mts)

npm test                      # coaching logic and app parts
npx supabase test db          # database
npx playwright test           # clicks through the app
(cd app && npx svelte-check --tsconfig ./tsconfig.json)
npm run build
```

`npx supabase db reset` empties the local database, including an open demo. `npx supabase migration up --local` doesn't.

## Publishing

1. All the tests above pass. GitHub only runs `npm test` and the build.
2. `npx supabase db push --remote --yes </dev/null`, then check with `npx supabase db query --remote --yes "select …"`.
3. `git push origin main`, then `gh run watch`.
4. Check that the live page contains the change.

The database goes first: the new app needs it. Keep updates working with the old app for the few minutes in between when possible.
