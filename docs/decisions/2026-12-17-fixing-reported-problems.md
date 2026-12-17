---
date: 2026-12-17T15:30
status: proposed
superseded_by:
affects: [.claude/skills/fixreports, scripts/risk.mjs, .github/workflows/checks.yml, CLAUDE.md, supabase/migrations/20261217100000_rpe_optional.sql, app/src/screens/ItemCard.svelte]
---
# Reported problems are fixed by an agent on the owner's Mac, in pull requests tested on GitHub; small app-only fixes may later merge alone

## Context

"Report a problem" (`#/report`, 2026-12-15) stores reports in `problem_reports`; only the founder reads them, in `#/reports`. The owner wants bugs fixed automatically, pull requests opened, and low-risk ones accepted without them. The first report (2026-12-16, id `cfb804bb`) asked not to require an RPE when "Suggest next week's target" is off. Fixing it needed the app, a database rule (`logs_check`, `check (not done or rpe is not null)`) and a look at the coaching (`suggest.ts`, `stats.ts`), so the first real report was one that must not merge alone.

What made this need a design:
- **Merging is publishing.** A push to `main` goes live; until now GitHub only ran `npm test` and the build. Database and click-through tests ran only on a Mac.
- **The repository is public**, and so are its pull requests and Actions logs. A report's text, device and screenshots are personal.
- **Reports are written by users**, later by anyone. A model that reads them must treat them as data, and what merges can't depend on its judgement.
- The owner's Claude account is personal, so Claude Approvals (which needs a Team or Enterprise organisation) isn't available.

## Decision

| Component | Change | What it does |
|---|---|---|
| `.claude/skills/fixreports/` | new | `/fixreports`: reads new reports (read-only, on the owner's Mac, where the project is already linked), sorts them (bug, wish, needs-info, not-a-bug, needs-owner), fixes bugs test-first in a `fix/<id8>` worktree, opens a pull request with a risk label, drafts a reply for each reporter. Never writes to the live database, pushes `main` or merges |
| `scripts/risk.mjs` | new | Decides `green` or `owner` from the changed files only. Green: at most 60 changed lines in `app/src/screens/**` and `app/src/lib/**` (except data, outbox, account, reports, version, contact, quotes), with a test, plus `docs/status.md` and `docs/app-map.md`. Everything else, every migration included, is `owner`. `/fixreports` runs the copy on `main`, so a branch can't loosen it |
| `.github/workflows/checks.yml` | new | On every pull request: unit tests, type check, build, then an empty local Supabase on GitHub's machine with the database tests, the server functions and every click-through test. Touches no live project and needs no secret |
| Pull requests | rule | Pull requests from reports mention `report:<id8>`, describe the problem in the agent's words, and never contain the report's text, a name, email, device or screenshot |
| Replies to reporters | unchanged | The owner sends them in `#/reports` and sets the status; the agent only drafts them |
| Report `cfb804bb` | first fix | Migration `20261217100000_rpe_optional.sql` drops `logs_check`. In `ItemCard.svelte`, when "Suggest next week's target" is off, the RPE is "(optional)" and a "Done" button logs the target; such a log shows "Done" instead of "RPE n" (`effort()` in `values.ts`). Suggestions already keep the target when a log has no RPE |

## Alternatives

- **A daily cloud scheduled agent.** Works when the Mac is off, but needs a database key that bypasses row-level security stored in the cloud. Worth it once reports come daily; today there is about one every few days.
- **All on GitHub (database webhook → Actions → Claude).** Fastest, but needs a server key in a public repository's secrets, Actions logs are public, and each run is paid per token. Rejected while the repository is public.
- **The agent judges risk itself.** Rejected: a report could talk it into "low risk". The script reads only file paths and sizes.
- **Keep the RPE required in the database for exercises with suggestions on**, with a trigger. Rejected as more machinery than it protects: suggestions already handle a missing RPE, and the app still asks for it there.
- **Claude Approvals** to let Claude approve green pull requests: needs a Team or Enterprise organisation.

## Steps

1. ✅ `checks.yml`, `risk.mjs` (tested in `app/test/risk.test.ts`), `/fixreports`. Check: the checks pass on this branch's pull request on GitHub.
2. ✅ The first report fixed this way, test-first (`e2e/rpe-optional.spec.ts`, `supabase/tests/v1a_test.sql`). To publish: `db push` first, then merge. Then the owner answers the reporter in `#/reports` and sets "fixed".
3. Owner, on GitHub: protect `main` (require the "Checks" jobs to pass before merging). Check: `gh api repos/:owner/:repo/branches/main/protection`.
4. Later, after about 10 report pull requests whose risk label the owner agreed with: turn on auto-merge in the repository settings, and let `/fixreports` run `gh pr merge --auto --squash` on `green` ones. That changes the rule "ask before pushing to `main`" for green fixes only, so `CLAUDE.md` changes in the same commit, after the owner's yes.

## Consequences

- Every pull request, from a person or the agent, now gets the full set of tests on GitHub. That's free on a public repository and takes several minutes.
- Fixing needs the owner's Mac and a typed `/fixreports`: nothing runs by itself yet. With `/loop` or a scheduled task it could; that needs a decision on where the database key lives.
- Every database change still waits for the owner and a `db push`, and is published database first.
- Undo: a green fix touches only the app, so `git revert` and a push bring the old app back; the database is untouched.
- When the app opens to the public, report volume and attempts to steer the agent grow: keep the 10-a-day limit per person, and add a limit on how many reports `/fixreports` takes per run.
