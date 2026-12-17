# How the docs work

Everything a new session needs is in the repository, so a session started from scratch loses nothing. `CLAUDE.md` is the short entry point; the rest is here. Private things (design documents with outside sources, backups, account details) are in `CLAUDE.local.md`, on the owner's Mac only.

## Which knowledge goes where

| It says… | It goes in |
|---|---|
| "never do X" | `CLAUDE.md` §Rules, one line, linked to its reason when there is one |
| what is built, what isn't, what's next | `status.md` (the only file that claims something is built) |
| the parts, who may call whom, the data, the invariants | `architecture.md` |
| every screen, its route, its file, how to reach it | `app-map.md` |
| how it looks: tokens, patterns, words | `design.md` |
| "we chose X over Y because…" | `decisions/YYYY-MM-DD-<topic>.md` |
| "we measured X and got Y", "X turned out wrong" | `findings/YYYY-MM-DD-<topic>.md` |
| the experiment itself: scripts, data, method | `../experiments/YYYY-MM-DD-<topic>/` |
| "a block is…", the app's words and the code's | `reference/` |
| "I stopped here; next is…" | `handoffs/YYYY-MM-DD-<topic>.md` (temporary) |
| a procedure of several steps run again and again | a skill in `.claude/skills/<verb-noun>/SKILL.md` |

File names are dated, not numbered (parallel sessions would take the same number), in `kebab-case`, with no `new`, `final` or `v2`. Write for someone who has never seen the project: name files by path, give numbers with units, use the app's words (`reference/words.md`). Diagrams in mermaid.

**The repository is public:** no emails, names of real users, keys, backups or private plans in any doc.

## Decision

```markdown
---
date: YYYY-MM-DDTHH:MM
status: proposed            # proposed | accepted | superseded
superseded_by:
affects: [app/src/screens/Week.svelte, supabase/migrations, coach-core/limits]
---
# <the decision in one sentence>

## Context        the problem, why now, what it builds on (with paths and numbers)
## Decision       what changes, component by component
## Alternatives   what was rejected and why
## Steps          what to do, in order, each with how to check it
## Consequences   what it makes easy, hard or forbidden; what's left for later
```

`proposed` until the owner agrees; `accepted` after. An accepted decision isn't rewritten: when it stops being true, write a new one and set `superseded` and `superseded_by` on the old one.

## Finding

```markdown
---
date: YYYY-MM-DD
status: current             # current | superseded
superseded_by:
evidence: experiments/YYYY-MM-DD-<topic>/
---
# <what was found, in one sentence>

## Question
## Method       enough to run it again
## Result       the numbers
## Meaning      what it implies, and the rule it produced, if any
```

## Handoff

Written by `/handoff` when work stops unfinished, on the branch it describes, and deleted before that branch is merged into `main`.

```markdown
---
date: YYYY-MM-DD
branch: design/stokes-pictures
worktree: <folder from `git worktree list`>
---
# <topic>

## Goal        what the work is for
## Done        what works now, with files and commits
## Next        the next steps, in order
## Open        what's unfinished, uncertain or untested
## Watch out   traps found; anything still running (servers, jobs)
```
