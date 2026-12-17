---
name: handoff
description: Write down unfinished work so a new session can continue it from scratch. Use when the user types /handoff, or when you stop with work left undone.
---

# Handoff

A handoff is for **unfinished** work. Finished work goes in `docs/status.md` and is merged instead. Format: `docs/README.md`, "Handoff".

1. **Check the facts first.** Run `git status`, `git log --oneline main..HEAD` and the tests that matter for the work. "Done" means it works now, not that it was tried.
2. **Commit everything on this branch** (never on `main`), half-finished work included: uncommitted work is lost when a worktree is removed. Failing tests are allowed: list them under *Open*.
3. **Move what lasts out of the handoff.** A choice → `docs/decisions/`. A measurement → an `experiments/` folder and `docs/findings/`. Something built → `docs/status.md`. A new or changed screen → `docs/app-map.md`. The handoff only points to them.
4. **Write** `docs/handoffs/YYYY-MM-DD-<topic>.md` with today's date, the branch, the worktree folder (`git worktree list`), and the five sections Goal, Done, Next, Open, Watch out.
   - *Next*: concrete steps in order.
   - *Watch out*: anything still running (dev server and its port, local database, server functions) and how to stop it; anything the owner still has to decide.
   - Name files by path and commits by hash. No story of the session.
5. **Commit** the handoff and those docs.
6. **Tell the owner** in three lines: the handoff's path; how to continue (`cd <worktree>` then `claude --agent <agent>`, or `claude --resume`); and that the handoff is deleted before the branch is merged into `main`.
