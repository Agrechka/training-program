---
date: 2026-12-17T12:30
status: accepted
superseded_by:
affects: [CLAUDE.md, docs, experiments, .claude/agents, .claude/skills, playwright.config.ts, e2e/demo.mts]
---
# Docs move out of CLAUDE.md into docs/, three role agents can work in parallel sessions

## Context

Until 2026-12-17 the project had two docs: `CLAUDE.md` (rules, the app's words, exercises, colours, the map of files, commands, publishing: 112 lines and growing) and `TODOS.md` (status). How the screens connect, how the app looks, why things were chosen and what experiments found lived only in past conversations: a new session started from scratch lost them. The owner asked for documentation organised like the Nutrimize repository (`CLAUDE.md` pointing to `docs/`, status, architecture, decisions, findings, experiments, agents run in parallel worktrees), a map of the app to consult before any interface change, and three agents: a designer, a climbing coach and a back-end architect.

## Decision

| Component | Change | What it does |
|---|---|---|
| `CLAUDE.md` | modified | Short entry point: purpose, map, commands, rules, how to work (status, experiments, decisions, agents, parallel sessions), what to read before touching what |
| `TODOS.md` → `docs/status.md` | moved | The only file that says what is built; same content |
| `docs/architecture.md` | new | Components, data flow, data owned, invariants, how to add each kind of thing, open questions; takes the exercise rules from `CLAUDE.md` |
| `docs/app-map.md` | new | Every route and screen, what's on it, how to reach it, and which screens a shared part changes |
| `docs/design.md` | new | Principles, tokens, patterns and words of the current minimalist design; takes the colour and icon rules from `CLAUDE.md` |
| `docs/reference/words.md` | new | The app's words and the code's; takes the Words table from `CLAUDE.md` |
| `docs/README.md` | new | Which knowledge goes where; formats of decisions, findings and handoffs |
| `docs/decisions/`, `docs/findings/`, `docs/handoffs/` | new | Dated files |
| `experiments/` | new | One dated folder per experiment; the first is the line of the day |
| `.claude/agents/designer.md`, `coach.md`, `architect.md` | new | Role agents, usable as a session (`claude --agent <name>`) or as a subagent |
| `.claude/skills/handoff/` | new | `/handoff`: write down unfinished work so a new session continues it |
| `playwright.config.ts`, `e2e/demo.mts` | modified | The dev server port can be changed with `APP_PORT` (default 5173), so two worktrees can run click-through tests at once |

Parallel sessions: each runs in its own git worktree on a branch `<agent>/<topic>` (`claude --agent designer -w design-<topic>`). Work is committed on the branch; the owner decides when it is merged into `main` and published, as before. The local Supabase stack is shared by every worktree.

## Alternatives

- **Keep everything in `CLAUDE.md`.** Loaded into every session, so it would grow past what is worth reading each time, and the map and design rules would crowd out the rules.
- **One `docs/` folder per part (app, coach-core, supabase) as in Nutrimize's projects.** GetStrong is one small app with one owner; one `docs/` is enough.
- **Pull requests and CI checks for every branch, as in Nutrimize.** More process than one person needs; merging locally after the owner's yes keeps today's publishing steps.

## Steps

| Step | What | Why |
|---|---|---|
| 1. ✅ **Docs** | Write `docs/` and move `TODOS.md`. Check: every path named in the docs exists | Nothing a new session needs stays only in a conversation |
| 2. ✅ **Agents and skill** | `designer`, `coach`, `architect`, `/handoff` | The owner's three roles, and a way to stop and continue |
| 3. ✅ **CLAUDE.md** | Rewrite it as the entry point; under 150 lines | It is loaded in every session |
| 4. ✅ **Port** | `APP_PORT` in `playwright.config.ts` and `e2e/demo.mts`. Check: all tests pass with the default | Two worktrees testing at once would otherwise share one dev server and test the wrong code |
| 5. ✅ **Check** | Unit, type, build and click-through tests | The refactoring must not change the app |

## Consequences

- A new session reads `CLAUDE.md`, then `docs/status.md`, and knows where everything else is.
- Every interface change also updates `app-map.md`; every built feature updates `status.md`; every measurement gets an experiment folder and a finding.
- Agents load only in a session started from the project folder (`~/misc/training-program`), not from `~/misc`.
- Two sessions shouldn't change the local database's migrations at the same time: the stack is shared.
