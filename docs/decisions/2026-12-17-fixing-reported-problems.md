---
date: 2026-12-17T15:30
status: proposed
superseded_by:
affects: [.claude/skills/fixreports, .claude/agents/report-judge.md, .claude/agents/fix-review-*.md, scripts/risk.mjs, .github/workflows/checks.yml, CLAUDE.md, supabase/migrations/20261217100000_rpe_optional.sql, app/src/screens/ItemCard.svelte]
---
# Reported problems go through a judge, a test-first fix and three reviewers on the owner's Mac, then a pull request tested on GitHub; small app-only bug fixes may later merge alone

## Context

"Report a problem" (`#/report`, 2026-12-15) stores reports in `problem_reports`; only the founder reads them, in `#/reports`. The owner wants bugs fixed automatically, pull requests opened, and low-risk ones accepted without them. The first report (2026-12-16, id `cfb804bb`) asked not to require an RPE when "Suggest next week's target" is off. Fixing it needed the app, a database rule (`logs_check`, `check (not done or rpe is not null)`) and a look at the coaching (`suggest.ts`, `stats.ts`), so the first real report was one that must not merge alone.

What made this need a design:
- **Merging is publishing.** A push to `main` goes live; until now GitHub only ran `npm test` and the build. Database and click-through tests ran only on a Mac.
- **The repository is public**, and so are its pull requests and Actions logs. A report's text, device and screenshots are personal.
- **Reports are written by users**, later by anyone. A model that reads them must treat them as data, and what merges can't depend on its judgement.
- The owner asked (2026-12-17) for extra care because it runs by itself: first an agent judges whether a report is worth fixing, then the fix, then three agents review it, after gstack's reviews, and the fix is improved until they agree.
- The owner's Claude account is personal, so Claude Approvals (which needs a Team or Enterprise organisation) isn't available.

## Decision

| Component | Change | What it does |
|---|---|---|
| `.claude/skills/fixreports/` | new | `/fixreports`: reads new reports (read-only, on the owner's Mac, where the project is already linked), sorts them (bug, wish, needs-info, not-a-bug, needs-owner), fixes bugs test-first in a `fix/<id8>` worktree, opens a pull request with a risk label, drafts a reply for each reporter. Never writes to the live database, pushes `main` or merges |
| `.claude/agents/report-judge.md` | new | Decides FIX, ASK, DECLINE or OWNER for one report, and restates the problem in its own words. Read-only tools (Read, Grep, Glob): it reads the user's text, so it can't change anything. Only it sees the report's text; the fixer and reviewers work from its statement |
| `.claude/agents/fix-review-code.md`, `fix-review-eng.md`, `fix-review-product.md` | new | Three reviewers, started together and fresh: the diff after gstack's `/review` (read-only), the engineering after `/plan-eng-review` (on the change as built), the running app after `/qa` (report-only). Each answers APPROVE or CHANGES with evidenced blocking findings. The fixer fixes and they look again, at most 3 rounds; still CHANGES → a draft pull request marked `needs-owner` |
| `scripts/risk.mjs` | new | Decides `green` or `owner` from the changed files only. Green: at most 60 changed lines in `app/src/screens/**` and `app/src/lib/**` (except data, outbox, account, reports, version, contact, quotes), with a test, plus `docs/status.md` and `docs/app-map.md`. Everything else, every migration included, is `owner`. `/fixreports` runs the copy on `main`, so a branch can't loosen it |
| `.github/workflows/checks.yml` | new | On every pull request: unit tests, type check, build, then an empty local Supabase on GitHub's machine with the database tests, the server functions and every click-through test. Touches no live project and needs no secret |
| Demo | new step | Once a pull request is open, `/fixreports` starts the app from the fix's worktree on a free port and `npm run demo` (a phone-sized window with made-up people, local database only), sets up the case if the demo lacks it, and tells the owner where to tap. The owner's verdict counts like a fourth review (asked for on 2026-12-17) |
| Green label | rule | `risk:green` needs all three: the script says green, the judge says it's a `bug` (a wish changes the product: the owner decides), and all three reviewers approved in the last round |
| Pull requests | rule | Pull requests from reports mention `report:<id8>`, describe the problem in the agent's words, and never contain the report's text, a name, email, device or screenshot |
| Replies to reporters | rule | The agent drafts each reply; with the owner's yes naming the report, status and text, it sets them on the live database (one `update` of `problem_reports` per report). A fix is answered only once it's live, with `fixed`; ASK gets `looking`, DECLINE `not_a_bug`. Without a yes, the owner sends it in `#/reports` (the owner's choice, 2026-12-17, after the first report was answered this way) |
| Report `cfb804bb` | first fix | Migration `20261217100000_rpe_optional.sql` drops `logs_check`. In `ItemCard.svelte`, when "Suggest next week's target" is off, the RPE is "(optional)" and a "Done" button logs the target; such a log shows "Done" instead of "RPE n" (`effort()` in `values.ts`). Suggestions already keep the target when a log has no RPE |

## Alternatives

- **A daily cloud scheduled agent.** Works when the Mac is off, but needs a database key that bypasses row-level security stored in the cloud. Worth it once reports come daily; today there is about one every few days.
- **All on GitHub (database webhook → Actions → Claude).** Fastest, but needs a server key in a public repository's secrets, Actions logs are public, and each run is paid per token. Rejected while the repository is public.
- **One reviewer, or reviewers that fix things themselves.** Rejected: three lenses catch different things (a correct diff can still miss the problem in the app), and a reviewer that also fixes reviews its own work. They only report; one fixer changes the code.
- **Skip the judge, fix everything.** Rejected: some reports are wishes that go against the design or a coaching rule; fixing them costs review time and makes noise.
- **The agent judges risk itself.** Rejected: a report could talk it into "low risk". The script reads only file paths and sizes.
- **Keep the RPE required in the database for exercises with suggestions on**, with a trigger. Rejected as more machinery than it protects: suggestions already handle a missing RPE, and the app still asks for it there.
- **Claude Approvals** to let Claude approve green pull requests: needs a Team or Enterprise organisation.

## Steps

1. ✅ `checks.yml`, `risk.mjs` (tested in `app/test/risk.test.ts`), `/fixreports` with the judge and the three reviewers. Check: the checks pass on this branch's pull request on GitHub.
2. ✅ The first report fixed, test-first, then tried through the whole pipeline (2026-12-17): judge FIX (wish); three approvals in round 1 with small notes, all taken; the owner tried the demo and asked for a tap on the circle instead of a "Done" link; three approvals in round 2. In round 1 the code reviewer skipped loading gstack's `/review`: the reviewers' files now say it is required (`e2e/rpe-optional.spec.ts`, `supabase/tests/v1a_test.sql`). To publish: `db push` first, then merge. Then the owner answers the reporter in `#/reports` and sets "fixed".
3. Owner, on GitHub: protect `main` (require the "Checks" jobs to pass before merging). Check: `gh api repos/:owner/:repo/branches/main/protection`.
4. Later, after about 10 report pull requests whose risk label the owner agreed with: turn on auto-merge in the repository settings, and let `/fixreports` run `gh pr merge --auto --squash` on `green` ones. That changes the rule "ask before pushing to `main`" for green fixes only, so `CLAUDE.md` changes in the same commit, after the owner's yes.

## Consequences

- Each report costs one judge run and 3 to 9 review runs on the owner's Claude subscription, and takes from a few minutes to about an hour. At most 5 reports per run.
- gstack's skills are on the owner's Mac (`~/.claude/skills`), not in the repository. Without them, the reviewers follow the same headings written in their own files.
- Every pull request, from a person or the agent, now gets the full set of tests on GitHub. That's free on a public repository and takes several minutes.
- Fixing needs the owner's Mac and a typed `/fixreports`: nothing runs by itself yet. With `/loop` or a scheduled task it could; that needs a decision on where the database key lives.
- Every database change still waits for the owner and a `db push`, and is published database first.
- Undo: a green fix touches only the app, so `git revert` and a push bring the old app back; the database is untouched.
- When the app opens to the public, report volume and attempts to steer the agent grow: keep the 10-a-day limit per person, and add a limit on how many reports `/fixreports` takes per run.
