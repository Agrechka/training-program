# GetStrong: status

Last updated: 2026-12-17

The only file that says what is built, what isn't, and what's next. The code is the truth: check an entry against it before telling the owner. ✅ marks what is built; anything without it is not. Keep entries short and dated; the reasons go in `decisions/`, measurements in `findings/`, and how things fit together in `architecture.md` and `app-map.md`. Update it in the same commit as the work.

## Where it stands

**Live, invite-only.** Training programs with blocks, ready-made plans for each phase and climbing style, weekly planning by day, logging (also offline), next-week suggestions, LogBook, achievements, exercise library with photos, friends, profile pictures (a drawn character or an own photo), a Feed with one card per person per day, fist bumps and comments with a place for the ones you got (Stokes), reporting a problem in the app, blocking, public or private profiles, Excel export, data download, account deletion.

**Ready for:** invited friends. **Not ready for:** the public. See below.

## Before opening to everyone

In this order. Nothing here is built unless marked ✅.

### 1. A short privacy page
Decided by the owner on 2026-12-13: no consent step and no separate health consent, because the app doesn't ask for medical information.
- One short page, linked from the login screen and Profile: who makes the app, what is stored and why, who can see it, who else handles it (Supabase, Brevo for login emails, GitHub Pages), how to download or delete it, how long backups are kept, and a contact address. A first draft was discussed in chat. Check every sentence against the app before it goes in.
- The page must say that some taps and the screens opened are counted, per person, to see how the app is used (`decisions/2026-12-18-count-taps.md`).
- A small line under the note field: "No need to share medical details".
- Delete people who asked to be erased from the backups too.
- ✅ Download my data. ✅ Delete my account.
- ✅ "Report a problem" in Profile opens a page in the app (`#/report`, not an email, the owner's choice on 2026-12-15): what went wrong, where, what they expected, whether it happens again, up to 3 screenshots, chosen, pasted (Cmd/Ctrl+V anywhere on the page, or Paste in a text field on a phone) or dropped on the page (2026-12-18, after a friend's comment). The app adds its version, the phone or browser, the screen size and its last 10 error messages. The person sees their reports, the status and the owner's answer. Only the founder sees everyone's reports, in Profile → "Reported problems" (`#/reports`), with a count of new ones; there is no email or push when one comes in. At most 10 reports a day per person. Screenshots are in the private `report-screenshots` bucket, and are included in "Download my data" and deleted with the account. Later: an AI agent could read new reports and suggest a fix.
- ✅ "Share your thoughts" in Profile (`#/message`, 2026-12-15): a topic and a message, emailed to the owner by the server function `send-message` through Brevo, subject "[GETSTRONG - FEEDBACK]", with the person's name, email, account and phone. Replying to the email answers them. Kept in the table `messages` (only the writer can read it there), at most 10 a day (no limit for the founder). Needs three secrets on Supabase, entered by the owner: `BREVO_API_KEY`, `MESSAGE_FROM`, `MESSAGE_TO`. Without them the page says messages aren't set up yet.
- ✅ "Trouble logging in?" on the login screen still opens an email with a fixed subject: someone who can't log in can't use a form. The address itself isn't written in Profile (the owner's choice, 2026-12-14), so someone without an email app doesn't see it there: put it on the privacy page.
- **Owner:** choose how long backups are kept. Before opening to the public, have someone qualified check the page, the choice to skip consent, and whether a minimum age is needed.

### 2. From invited people to anyone
Today `before_user_created_hook` refuses any email that isn't in `allowed_emails`.
- Replace the list with open sign-up, or first a waiting list that lets in small groups.
- Protect sign-up from bots: captcha, and limits on codes per person and per hour.
- ✅ The owner sends new people a friend request, which waits in Friends to be accepted or declined. The welcome card doesn't mention it: the first invited friend accepted it there without noticing.
- With many people, the owner's "Requests sent" list fills up with everyone who hasn't answered: hide or group those.
- Change the texts that mention invitations: the sign-up refusal, "Delete my account", and `/invitefriend`.
- Login emails: check the daily limit of the Brevo plan, and send from an own domain so they don't land in spam.
- Move Supabase to the paid plan, for daily backups and no pausing. Worth doing as soon as others rely on the app.

### 3. Reporting and safety
- Report a person, comment, photo or exercise. A place for the owner to see reports, and to remove content or an account.
- Terms of use: training advice is not medical advice, at your own risk.
- ✅ Blocking. ✅ Unique names (but look-alike spellings are still possible).

## Donations
- ✅ "Support GetStrong" in Profile opens the owner's Ko-fi page (`DONATE_URL` in `app/src/lib/contact.ts`; empty hides it).
- ✅ Numbers, for the owner only (2026-12-18, `decisions/2026-12-18-owner-numbers.md`, migration `20261218170000_owner_numbers.sql`, live 2026-12-18): Profile → "Numbers" (`#/numbers`): invited, signed up, opened today and this week, the funnel from invitation to a logged session, each of the last 30 days (tap one), training and friends, taps on buttons and screens opened. Worked out live by the database (`owner_numbers()`), without her accounts (the founder's and those in `not_counted`).
- ✅ Taps are counted (2026-12-18, `decisions/2026-12-18-count-taps.md`, migrations `20261218160000_taps.sql` and `20261218180000_taps_grant.sql`, live 2026-12-18; until the second, taps from the app were refused, `findings/2026-12-18-live-tables-get-no-rights.md`): Support GetStrong, Auto-plan week, Undo, moving a card, Download my data, the "i" of a block and of the start date, and which screens are opened (by name only). Table `taps`: only insertable by the person, read by nobody through the app; in "Download my data"; the owner reads the counts with a query on the database, without her own accounts.
- Keep it a gift: nothing in the app is unlocked by it, otherwise it becomes a sale with other rules.
- **Owner:** check what donors see about you on Ko-fi, and how donations are taxed.

## Built recently

- ✅ The same exercise up to 35 times a week, so up to 5 times on a day (2026-12-18, was 7): "Times a week" in the block editor, the check on `exercises.sessions_per_week` (migration `20261218140000_times_a_week.sql`), `LIMITS.maxTimesAWeek`. Auto-plan spreads them (10 a week: 1 or 2 a day). `decisions/2026-12-18-same-exercise-several-times-a-day.md`.

Profile pictures, the home page top, the line of the day, names, invitations, search and the Feed (2026-12-15 to 2026-12-16).
- ✅ Profile → tap the picture → `#/picture`: "Use my own photo", Woman/Man, 15 drawn characters (5 rows of 3), then two rows of 7 equal circles: 7 hair colours for everyone (a man who taps his colour again goes bald, with a hint; his beard keeps the colour), then skin and small previews of each hairstyle or beard. The big picture opens full screen there too. Hats, glasses and clothes come with the character. Drawings are our own, in `app/src/lib/avatar-art.ts`; the sketch page they came from was a scratch file.
- ✅ A mantra (`profiles.mantra`, 100 characters at most), written by tapping the line under the picture on the same screen: shown under the picture and full screen, in place of the character's line. Seen, like the photo, only by whoever can see the profile.
- ✅ Before choosing, everyone gets a character picked from their account id: always the same, chosen at random.
- ✅ Stored in `profiles.avatar` (the look) and `profiles.photo_path`. Photos: a 320 px square JPEG in the private `profile-photos` bucket, in "Download my data", deleted with the account. A new photo or a character deletes the old photo.
- ✅ Who sees what (`pictures()`): the character is seen by everyone, like the name, so friend requests and search show it; the photo only by whoever can see the profile; nothing between people who blocked each other.
- ✅ Shown in the Feed, friend requests, friends, search, and at the top of a friend's page, where a tap shows it full screen with the character's line.
- ✅ Top of the home page (2026-12-16, `Me.svelte`): "Welcome back, name", and my picture small on the right; a tap shows it full screen with the mantra. Changes are made in Profile. Without a name: "Welcome back" and "Add your name in Profile". The mantra is also shown and editable on Profile (`Mantra.svelte`, a pencil on the picture opens the picture screen), and shown under a friend's name on their page. Choosing another character brings its own line back. Each comment has its writer's picture beside it, and mine is beside the comment box.
- ✅ Line of the day (2026-12-16): under "Welcome back", centered with a gold quotation mark, one motivational line a day, the same for everyone, changing at local midnight; all of them are shown once before any comes back (`quote.ts`, `quotes.json`). Written by the `motivational-writer` agent (Haiku); kept only when two `motivational-judge` agents (committed climber) both said yes (514 of 2,069; one about climbing on torn skin taken out, the 13 longest dropped, leaving 500), then when the `motivational-clarity-judge` said yes in two runs of its stricter versions (373 of 500). How it was made and how to add more: `experiments/2026-12-16-line-of-the-day/`. `/deletequote` (2026-12-18) removes a line the owner dislikes, today's or one found by a few words, and keeps it in `data/removed-by-owner.json` so it never comes back; another line shows that day once the app is published.
- ✅ Right after the first login, someone without a name is asked "What should friends call you?", pre-filled with the start of their email (2026-12-15, `NameFirst.svelte`). "Later" isn't asked again on that phone. Nothing is set without them confirming, so the email start is never shown on its own.
- ✅ `/invitefriend` emails the invitation itself (2026-12-15, server function `send-invite`): from the `MESSAGE_FROM` address through Brevo, signed with the founder's name, replies back to that address. Only the project's server key can call it, which the command fetches on the owner's Mac, and only to an address on the list. If it fails, the command opens a draft as before.
- ✅ Find a friend by name, or by their whole email address (2026-12-15, `search_people`): only an exact address finds someone, any case, and the address is never shown. Someone without a name yet shows as "A climber without a name yet".
- ✅ Feed: one card per person per day, picture and name first, exercises as small rows. A tap on a row shows the result, note, fist bump and comments.
- ✅ Exercises someone makes have ticks instead of a type (2026-12-17, `decisions/2026-12-17-track-numbers-instead-of-type.md`): sets, reps, edge size, time, weight, distance, in any combination, changeable later without touching logs. "Climbing" is one of the things an exercise trains. Needs the migration `20261217120000`, pushed before the app.
- ✅ Planning and logging (2026-12-17): a number or "Max set", the same or different for each set, rest in the plan, weight below 0 with a + / − button (never suggested, unless the person's own weight is already below 0).
- ✅ Tapping an RPE keeps the card open, says what the number means, and shows the last log with an RPE in one line: "Last log", date, numbers, RPE (2026-12-17). A log without an RPE isn't shown there.
- ✅ A target changed by hand in Edit week drops the reason of the old one ("+1 kg since last week (RPE 8)" no longer shows) (2026-12-17).
- ✅ No Save button on an exercise (2026-12-17): what is filled in saves itself 0.7 s after the last change, and at once when the card closes; "Saved" shows a moment. Not yet logged: the RPE logs it, and so do changed numbers when the RPE is optional. For an adaptive one the numbers wait for the RPE (closing without one drops them). A note or a day alone waits for that, or for Skip; a skipped one keeps its note. For a hang the meaning follows its length.
- ✅ "Adaptive" replaces "Suggest next week's target" (2026-12-17): offered only where the app can change the target, sets and reps or hangs, with equal sets and no max. Others never require an RPE. Tapping the circle of an open adaptive exercise without one says so in red.
- ✅ The line of the day fills its lines on any screen (2026-12-17, `app/src/lib/fit-text.ts`): 13 to 18 px, as close to 15 px as possible, words spread evenly over the lines. A line that fits on one line stays as it is.
- ✅ Swap in "Edit week" too (2026-12-17), from this week on, keeping the planned days. Not for an exercise already logged this week: swapping would take the log away. Removing an exercise always asks first.
- ✅ "Find climbers" (2026-12-18, `decisions/2026-12-18-public-climbers-list.md`, migration `20261218130000_find_people.sql`, live 2026-12-18): a button on Friends opens its own page with one box. Empty: public climbers A–Z, more as you scroll. Letters: anyone whose name, or a word of it, starts with them; private ones with a lock, their page stays private. A whole email address finds that person. "+ Add" on each.
- ✅ A friend's page: a small "✓ Friend" tag under the name, the mantra under it with the whole width.
- ✅ A friend's page shows their week as their home page does (2026-12-18): "Not planned", then the 7 days with "Today", time per day and "Rest", in their order, with "1/2" numbers. Before anything is planned, one list. After week 1 their week's first day is private, so the block's start day stands in for it.
- ✅ Custom block (2026-12-18, `decisions/2026-12-18-custom-block.md`, migration `20261218120000_custom_block.sql`, live 2026-12-18): "Custom" under the phases on the program card and in New block, open any time. It starts with no exercises, has a name of its own (changed in Edit week), follows general fitness's rules, and ends with a deload week. It doesn't count in the order of phases: after power and a custom block, power is still open, strength isn't.
- ✅ While making or editing a block, the totals read "7 a week · 4 h 50 · about 41 min per day" on one line next to "Exercises" (shrinking a little on small phones). "Use the protocol" moved under the list.
- ✅ "Auto-plan week" on My week (2026-12-18, `coach-core/src/autoplan.ts`, `decisions/2026-12-18-auto-plan-week.md`): places each session on a day following the block's tips, and in order in the day (hangs, climbing, strength, mobility, cardio); each tap gives another good week. Mid-week, logged ones stay and the rest goes from today on. Then any card can be dragged by its grip to another day or place (`week_items.day_order`, migration `20261218100000_day_order.sql`, live 2026-12-18). The next week copies the plan. Session numbers ("1/2", "2/2") are given after, in the week's order from day 1, then by place in the day, so 2/2 never comes before 1/2. One climbing session a day. The separate "Plan your week" screen is gone. From the week's start, "Not planned" is on top with the 7 days under it, an empty one says "Rest" until something is put in it. By hand (2026-12-18): while a card moves, 7 day squares come up at the bottom (letter, the day's time or "Rest", "Not planned" under them): drop it on one to put it at the end of that day, or tap the grip, then a day. The grip is a button, so the keyboard works too (Enter, then a day; Escape cancels). The page no longer scrolls by itself during a drag; after a move it shows the card on its day, and "Moved to Saturday · Undo" (or "Week planned · Undo" after Auto-plan) stays 6 s above the tab bar (2026-12-18, `decisions/2026-12-18-moving-a-card-no-auto-scroll-and-undo.md`).
- ✅ Done on its planned day (2026-12-18, owner's rule after problem report e3bbf859): an exercise marked done is logged on the day it's planned for in My week, so the LogBook calendar shows it there, not on the day it was ticked: that weekday in the week's 7 days (`dateOfDay` in `app/src/lib/pace.ts`). Once done, changing its RPE, numbers or note keeps its date. Auto-plan puts a done one on its own day and never changes its date; one done outside the week's 7 days stays under "Not planned". Moved to another day, a done one takes its date along (Undo too); to a later day it can't: "Not yet: Friday hasn’t come". A planned one can't be marked done before its day: "Not yet: planned for Saturday" under the card, and an RPE doesn't log it either. One done before this rule on a later day stays editable, on its date. A planned one has no "Day" field any more; "Not planned" ones keep it, and their date, but only from the week's first day: an earlier one typed in says "Pick a day from Monday 14 December" and isn't saved (owner, 2026-12-18). Skips are unchanged (logged today, or the day picked). Logs made before keep their date until the card is moved.
- ✅ The home card says how much I trained this week and whether I keep up (2026-12-17, `app/src/lib/pace.ts`), counted in time. The program's name and its goal sit small at the top ("Winter · Send my 7C project", 2026-12-18): a long goal is cut with "…", a tap shows it whole; the name opens the program. "Week 1 of 5" is on the phase's line, on the right. The deload week reads "Deload ⓘ" and "After power" on the same line; its sentence is behind the "i". The deload week can be changed in Edit week ("Edit deload week", 2026-12-18): this week only, swaps from light exercises, no "End block". Under the phase: "Trained this week", "1 h 30 of 2 h 30" big, and a few words on the right: "On schedule" (between what was due by last night and by tonight, the week's time × day ÷ 7; no margin since 2026-12-18, the owner found the half-day margin confusing), "Ahead of schedule" (more than today's share), "1 h 05 behind" (any amount short of last night's line), "All done", "Finish by Sunday" (the next week has started on day 8; this one can be finished until day 14, yellow), "Easy week" (deload). Then 7 little bars, one per day, each a seventh of the week's time, green, or yellow when behind; the days' letters under them start on day 1, today in bold. Then "2 exercises left". Day 1 is week 1's day 1 + 7 days a week (see below), whatever weekday it is. Planned days don't change it. Today is never late, and skipped ones leave the totals.
- ✅ Weeks of 7 days on a fixed rhythm (2026-12-18, owner, `decisions/2026-12-18-weeks-of-seven-days.md`): week 1 starts on the day chosen, any weekday; week n 7 × (n − 1) days later (`programs.week_one`, migration `20261218150000_week_one.sql`, live 2026-12-18: blocks running then kept the day their current week really started). Before its 7 days are over, a week is finished only once everything is logged, done or skipped ("Log or skip every exercise to finish before Monday" under a greyed "Finish week"). Then home shows the next week at once: "Starts Monday", it can be planned (Auto-plan, moves, Edit week), nothing ticked, and "Deload week starts Monday 21 December" instead of "Finish week". A block that starts later looks the same. Not finished by day 14: "It’s been a while.", "Stopped in week 2", and "Restart Strength": the same block again from week 1, on its weekday nearest today, with the same exercises and targets; the old one ends, its logs stay (in the deload week: "Choose your next block"). A next block started within 14 days of the last week of the one before keeps the rhythm: the Editor shows its date, fixed, with an "i".
- ✅ A new block suggests starting on Monday (2026-12-18, owner, `decisions/2026-12-18-start-on-a-monday.md`): when its date isn't fixed by the rhythm, New block shows "Start": "Today · Friday", "Monday · 21 December" (chosen in advance) or "Other day" (a date field), and "Every week and block starts on a Monday." under them. "Restart" keeps the block's weekday: week 1 starts on the nearest one, at most 3 days before or after today.
- ✅ A skipped exercise has "Undo skip" in its card, instead of "Clear" (2026-12-17).
- Not yet: pictures in Stokes and next to comments. Fist bumps now take two taps in the Feed: watch whether friends still give them.

## Next features
- **Time of an exercise someone made:** counts as 1 min in the weekly plan, unless they typed minutes. Later an AI estimates it when the exercise is created (`coach-core/src/duration.ts`).
- **Swaps of an exercise someone made:** they use the body part the person chose, and the block's phase. Later the AI that estimates the time also proposes the body part and the phase.
- **Pause for a trip or injury.** The table and the rules for coming back exist, but nothing in the app creates a pause.
- **Dates of the whole training program.** `timeline.ts` calculates them, no screen shows them.
- **AI weekly review.** Not built. Reads the week and suggests changes; `validate.ts` keeps its numbers within `limits.ts`. Needs the owner's Claude API key, stored as a Supabase secret, and a limit on use. Add it to the privacy policy first: training notes would go to an AI provider.
  - Give it each exercise's description, and anonymous progress of public climbers on the same exercise. Read other people's logs as the signed-in user, so private profiles never count. Their texts are untrusted: pass them as data. Compare change in %, not kg; small groups aren't evidence.
- **Recently deleted:** undo deleting a block or program for 30 days.
- **Invite button** in the app for the owner, instead of `/invitefriend`.
- Notifications on the phone itself, when the app is closed. Inside the app, a red dot on Friends shows friend requests and new stokes: fist bumps and comments on your training (`news.svelte.ts`). Answers to a comment you wrote on someone else's training don't count yet.

## Open questions for the owner
- The words for each RPE (`coach-core/src/rpe.ts`) are general coaching knowledge. Do they match how you use the numbers? For hangs, RPE 8 now means 8/10 of your longest hold: 7 s is about 2 s before falling, while the recommended hangs say "RPE 8, stop about 3 s before you would fall" (`catalog.ts`). Which one is right?
- Hangs in Strength blocks: add 1 kg after RPE 7–8 (today), or only up to RPE 7 and hold at 8?
- The "i" texts about each block were written from general coaching knowledge. Do they match how you train?

## Fixing reported problems
- ✅ `/fixreports` (2026-12-17, proposed in `decisions/2026-12-17-fixing-reported-problems.md`): on the owner's Mac, reads the new reports; `report-judge` decides which are worth fixing; the fix is made test-first; three agents review it (code, engineering, the running app, after gstack's `/review`, `/plan-eng-review` and `/qa`) in up to 3 rounds; then a pull request per report with a risk label (`scripts/risk.mjs`, the judge and the reviewers), a demo window to try it with made-up people, and replies to the reporters, set on the live database with the owner's yes once the fix is live. Tried on the first report (2026-12-17): two review rounds and one change from the owner's demo. The owner merges, runs `db push` when needed, and sends the replies in `#/reports`.
- ✅ Every pull request runs all the tests on GitHub (`checks.yml`), the database and click-through tests too.
- ✅ First report fixed: when an exercise isn't adaptive, a tap on the circle logs the exercise without opening it (shown as "Done"); opened, the RPE is optional (the owner's choice after trying the demo, 2026-12-17). Needs its migration pushed before the app.
- **Owner:** protect `main` on GitHub so the checks must pass before merging.
- Later: green pull requests merge alone, after about 10 whose label the owner agreed with. Running `/fixreports` by itself (on a schedule) needs a decision on where a database key would live.

## Docs and agents
- ✅ Docs reorganised (2026-12-17): `CLAUDE.md` stays short and points to `docs/` (this file, `architecture.md`, `app-map.md`, `design.md`, `reference/words.md`, `decisions/`, `findings/`, `handoffs/`) and to `experiments/`. Three role agents, `designer`, `coach` and `architect`, can run as parallel sessions in their own worktrees (`decisions/2026-12-17-docs-agents-and-parallel-sessions.md`).

## Known limits

- A week finished before its 7 days with something not logged is refused by the app only; the database still accepts it (an old app, a direct call).
- Moving cards by hand was not tried on a real iPhone.
- Auto-plan counts a climbing session someone made, without tags, as a limit session.
- Progress over time isn't compared for max sets or sets that differ: only the last time is shown.
- Not tried on a real iPhone: the number boxes and the + / − button for weight.
- "1/2" counts in the week's order (`app/src/lib/order.ts`), but lowering the sessions per week in Edit week still removes the ones made last. If one of those is logged, it refuses, even when an earlier one isn't.
- Not tried on a real iPhone: the Excel and data downloads, and writing a comment with the keyboard open (the field closes on a tap elsewhere, not on scrolling). Not tried for real: the email draft of `/invitefriend`.
- Searching other climbers' exercises takes about 1.6 s with 500 people (local test, 2026-12-13). The count of climbers per exercise is the slow part. Many people at the same moment wasn't tested.
- Fist bumps are counted by the server and their names load 50 at a time (tested with 120 on one thing). Comments aren't: a page loads every comment of the cards it shows, though each card shows the last 3. Fine for friends; with hundreds per card, load them in pages too.
- In the Excel export, weeks that haven't started are a copy of the latest week, and dates assume 7 days per week from the block's start.
- The click-through tests share the fake Brevo port and a few rows: run them with `--workers=1` (GitHub does), or `message` and `invite` can fail together.
- On GitHub, `gym-loop.spec.ts` "every tab fills the screen" failed once (the menu bar measured while a tab was loading) and passed when rerun (2026-12-17).
- The local test `social.spec.ts` once failed on the order of activities; probably the test database's clock after the Mac slept.

## getstrong.now

- ✅ Live since 2026-12-14, with https, and the old address forwards to it. The domain is at Porkbun and verified on GitHub: keep its TXT record.
- Set the site address in Supabase (only matters for links in emails; logging in uses a code).
- Later: login emails from our own domain (Brevo, needs DNS records).
