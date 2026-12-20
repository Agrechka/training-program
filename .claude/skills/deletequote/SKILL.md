---
name: deletequote
description: Remove a line of the day the owner doesn't like from the list, so another one shows today, and keep it from coming back. Usage - /deletequote (today's line) or /deletequote <a few words from the line>
argument-hint: "[a few words from the line]"
disable-model-invocation: true
---

# Delete a line of the day

The user typed: `$ARGUMENTS`

Typing this command is the owner's go-ahead to remove one line from `app/src/lib/quotes.json` and commit it on the current branch. It is **not** a yes to publish: the line stays live until the app is published (`CLAUDE.md`, Publishing), which needs its own yes.

The line of the day is the same for everyone and worked out in the app from the list (`app/src/lib/quote.ts`): removing one line reshuffles the order, so another line shows today, and every line still shows once before any repeats.

1. From the `training-program` folder (or the worktree you are in), see which line it is, without changing anything:
   `node .claude/skills/deletequote/delete.mjs --check $ARGUMENTS`
   - Without words, it takes **today's** line on this Mac.
   - With words, the one line that contains them. `SEVERAL LINES MATCH` or `NO LINE MATCHES`: show what it printed and ask for other words.
2. If the line isn't clearly the one the owner meant (they quoted other words, or it's after midnight and they may mean yesterday's), show it and ask. Otherwise go on.
3. Remove it: `node .claude/skills/deletequote/delete.mjs $ARGUMENTS`. It writes the list, adds the line to `experiments/2026-12-16-line-of-the-day/data/removed-by-owner.json` (so writers never bring it back), and prints `TODAY NOW:`.
4. Check: `npx vitest run app/test/quote.test.ts`.
   `HOLIDAY LINE:` means it is a holiday's own line (`app/src/lib/holiday-quotes.json`): that day then shows one from the list. Say so, and in step 5 add that file instead of `quotes.json`.
5. Commit only these two files: `git add app/src/lib/quotes.json experiments/2026-12-16-line-of-the-day/data/removed-by-owner.json && git commit -m "Line of the day: remove one the owner didn't like"` (with the usual co-author line).
6. Tell the owner, in plain words: the line removed, the line that shows today instead, how many are left, and that it goes live with the next publish. If they want it live now and they are on `main` with nothing else waiting, ask before `git push origin main`.

Never edit `quotes.json` or `holiday-quotes.json` another way, and never remove more than the one line asked for.
