# GetStrong

A climbing training tracker for phone and computer, built by and for a professional climber and friends. It replaces a Google Sheet.

- **Live:** https://getstrong.now (GitHub Pages; the old address, agrechka.github.io/training-program, forwards there) with a Supabase project called GetStrong.
- **Private notes** (design documents, backups, account details): `CLAUDE.local.md`, on the owner's Mac only.

Explain in plain words, say what was and wasn't tested, and show screenshots of changes.

## Starting a session

1. Read `docs/status.md`: what is built, what isn't, what's next, open questions.
2. If you are on a branch other than `main`, read `docs/handoffs/` for that branch and continue from it.
3. Before touching something, read what the table at the bottom names.

Start sessions from this folder (`~/misc/training-program`), so the agents and skills below load.

## Map

| Path | What |
|---|---|
| `docs/status.md` | What is built, what isn't, what's next. The only doc that claims something is built |
| `docs/architecture.md` | Components, data flow, data owned, invariants, how to add each kind of thing |
| `docs/app-map.md` | Every screen and route, what's on it, how to reach it, which file draws it |
| `docs/design.md` | The look: principles, tokens, patterns, words |
| `docs/reference/words.md` | The app's words and the code's (Block = `programs`, Training program = `cycles`…) |
| `docs/decisions/`, `docs/findings/` | Why things were chosen; what was measured. Formats in `docs/README.md` |
| `docs/handoffs/` | Unfinished work, on its own branch |
| `experiments/` | One dated folder per experiment: scripts, data, results |
| `coach-core/src/` | Coaching logic without any screen: `catalog.ts`, `protocol.ts`, `guide.ts`, `limits.ts` (every coaching number), `suggest.ts`, `duration.ts` |
| `app/src/screens/` | One file per screen or part of one (Svelte 5); routes in `app/src/App.svelte` |
| `app/src/lib/` | Data access and shared state (`data.svelte.ts`, `social.ts`, `outbox.ts`…) |
| `supabase/migrations/` | The database, in order. Privacy is decided here, in `can_view()` |
| `supabase/functions/` | Server functions: `send-message`, `send-invite` |
| `supabase/tests/` | Database tests, mostly who can see what |
| `e2e/` | Tests that click through the app; `demo.mts` opens a demo |
| `.claude/agents/` | `designer`, `coach`, `architect`; the line-of-the-day writer and judges; `report-judge` and three `fix-review-*` agents for `/fixreports` |
| `.claude/skills/` | `/invitefriend <email>`, `/fixreports`, `/handoff`, `/deletequote` (a line of the day the owner dislikes) |
| `scripts/risk.mjs` | Whether a fix may merge without the owner (`green`) or not |

## Commands

Needs Docker for the local database. Add `</dev/null` to `supabase` and `psql` commands: they can wait for input.

```sh
npx supabase start            # local database (shared by every worktree)
npm run dev -w app -- --host 127.0.0.1 --port 5173 --strictPort
npm run demo                  # a phone-sized window with made-up people (needs both of the above)
npx supabase functions serve --env-file supabase/functions/test.env   # server functions; emails go to a fake Brevo (e2e/fake-brevo.mts)

npm test                      # coaching logic and app parts
npx supabase test db          # database
npx playwright test           # clicks through the app (APP_PORT=5174 to use another port)
(cd app && npx svelte-check --tsconfig ./tsconfig.json)
npm run build
```

`npx supabase db reset` empties the local database, including an open demo. `npx supabase migration up --local` doesn't.

## Rules

- **This repository is public.** No emails, names of users, keys, backups or private plans in files or commits. One exception: the public contact address on our own domain (`app/src/lib/contact.ts`).
- **Never mention an outside coach or coaching brand** in the app, prompts, texts, code or docs. Principles are in our own words.
- **Ask before changing the live database or pushing to `main`.** Pushing publishes the app. A yes covers only what the question named.
- **Back up the live data first** if an update removes or rewrites anything.
- Never change a migration that is already live: add a new one.
- A new table writes its rights out in its migration (`grant` only what the app needs): the live project gives new tables none, the local one gives them all, so local tests can't catch it (`docs/findings/2026-12-18-live-tables-get-no-rights.md`).
- Secrets (email key, Supabase token, API keys) are entered by the owner, never pasted in chat.
- Never suggest negative weight, unless the person's own weight is already below 0: if a hang is too hard, the hold should be bigger. People can enter it themselves (a pulley).
- Max hangs have about 3 minutes' rest after every hang. 7 s on with short rests is repeaters, a different exercise.
- Easy climbing belongs only in General fitness and the deload week. Other training weeks use limit or project sessions.
- Every block ends with one deload week. It always starts the same (`coach-core/src/deload.ts`, not configurable); in that week, "Edit week" can change it for this week only. `programs.weeks` counts training weeks: the deload is week `weeks + 1`.
- Adding a recommended exercise: only with a source actually read, and the owner's yes before it goes live (`docs/architecture.md` §7).
- Style: minimalist, light, few words, details on tap (`docs/design.md`).

## Writing things down

Nothing should live only in a conversation: a new session must be able to start from scratch.

- **Status:** when something is built, changed or removed, update `docs/status.md` in the same commit. Answered questions leave "Open questions"; new limits go to "Known limits".
- **Experiments:** anything run to find something out (a measurement, a trial of agents or models, a benchmark, a one-off pipeline) goes in `experiments/YYYY-MM-DD-<topic>/` with a `README.md` (question, method, results, outcome), its scripts and its small data. What it found goes in `docs/findings/`. Rules in `experiments/README.md`.
- **Decisions:** a choice someone might question (data model, privacy, coaching rule, design pattern) goes in `docs/decisions/`; the owner's choices too, with the date.
- **Interface:** a new or changed screen, route or shared part updates `docs/app-map.md`; a new pattern updates `docs/design.md`.
- **Unfinished work:** `/handoff` before stopping.

## Agents and parallel sessions

| Agent | For |
|---|---|
| `designer` | How screens look and work, wording in the app, design reviews |
| `coach` | Blocks, plans, exercises, progressions, coaching numbers and texts, the owner's own training |
| `architect` | Database, privacy, migrations, server functions, offline sync, publishing, costs |

- **As a subagent:** ask one or several at once for advice or a review; they answer without editing unless asked.
- **As parallel sessions:** `claude --agent designer -w design-<topic>` (or `coach-<topic>`, `arch-<topic>`) opens its own worktree and branch, `design/<topic>` and so on. Run `npm ci` there first. Each commits on its branch; the owner says when a branch is merged into `main` and published. The local database is shared, so only one session changes migrations at a time, and two worktrees testing at once use different ports (`APP_PORT`).
- **Continuing:** `git worktree list`, `cd` to the folder, `claude --agent <name>` (or `claude --resume`).

Why this layout: `docs/decisions/2026-12-17-docs-agents-and-parallel-sessions.md`.

## Publishing

1. All the tests above pass. GitHub only runs `npm test` and the build.
2. A branch is merged into `main` locally after the owner's yes (`git checkout main && git merge <branch>`), with its handoff deleted.
3. `npx supabase db push --remote --yes </dev/null`, then check with `npx supabase db query --remote --yes "select …"`.
4. `git push origin main`, then `gh run watch`.
5. Check that the live page contains the change.

The database goes first: the new app needs it. Keep updates working with the old app for the few minutes in between when possible.

## Read before touching

| Before changing… | Read |
|---|---|
| anything | `docs/status.md` |
| a screen, its words or its look | `docs/app-map.md`, `docs/design.md` (or ask `designer`) |
| coaching logic, blocks, exercises, numbers | `docs/architecture.md` §6–7, `coach-core/src/limits.ts` (or ask `coach`) |
| the database, a server function, logins, publishing | `docs/architecture.md`, `supabase/migrations/` (or ask `architect`) |
| the line of the day | `experiments/2026-12-16-line-of-the-day/README.md` |
| a doc, decision, finding or handoff | `docs/README.md` |
