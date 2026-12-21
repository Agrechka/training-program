# GetStrong: map of the app

Every screen, how to get there, what's on it and which file draws it. Read it before any change to the interface, and update it in the same commit when a screen, route, button that leads somewhere, or shared part changes. The look (colours, type, spacing, patterns) is in `design.md`.

Routes are hash routes (`https://getstrong.now/#/friends`), chosen in `app/src/App.svelte`. Every screen file is in `app/src/screens/`.

## 1. The map

```mermaid
flowchart TD
  login[Login<br/>email + 6-digit code] --> name{Has a name?}
  name -- no, once --> namefirst[NameFirst<br/>What should friends call you?]
  name -- yes --> home
  namefirst --> home

  subgraph tabs [Bottom bar: Nav.svelte]
    home["My week  #/"]
    logbook["LogBook  #/logbook"]
    exercises["Exercises  #/exercises"]
    friends["Friends  #/friends"]
    profile["Profile  #/profile"]
  end

  home -- no program --> program["Training program  #/program"]
  home -- program card: choose a phase --> editor["Block editor  #/editor/‹phase›"]
  home -- pencil: Edit week --> editweek["Edit week  #/editor"]
  home -- goal --> program
  home -- trophy --> achievement["New achievement  #/achievement"]
  home -- Finish week --> review["Weekly review  #/review"]
  home -- exercise details --> exform["Exercise  #/exercise/‹id›"]
  review --> home
  editor --> home
  program --> home

  logbook --> logprog["Training programs  #/logbook/programs"]
  logbook --> pastblock["Past block  #/logbook/block/‹id›/‹week›"]
  logprog --> pastblock

  exercises --> exapp["GetStrong  #/exercises/app"]
  exercises --> excom["Community  #/exercises/community"]
  exercises --> exform
  exercises -- + New exercise --> exnew["#/exercise/new"]
  exapp -- make my version --> excopy["#/exercise/new/‹recommended id›"]
  excom --> person

  friends --> flist["Friends  #/friends/list"]
  flist --> ffind["Find climbers  #/friends/find"]
  friends --> stokes["Stokes  #/friends/stokes"]
  friends --> person["A person  #/person/‹id›"]
  flist --> person
  stokes --> pastblock

  profile --> picture["My picture  #/picture"]
  profile --> achievement
  profile --> report["Report a problem  #/report"]
  profile --> message["Share your thoughts  #/message"]
  profile -- founder only --> reports["Reported problems  #/reports"]
  profile -- founder only --> numbers["Numbers  #/numbers"]
  message --> report
  reports --> person
```

## 2. Screens

The **bottom bar** (`Nav.svelte`) shows on the five tab screens, with the current tab highlighted. Every other screen has "‹ Back" at the top instead. The Friends icon gets a red dot for friend requests and new stokes (`news.svelte.ts`).

| Route | File | Tab | What's on it | Comes from |
|---|---|---|---|---|
| *(not logged in)* | `Login.svelte` | — | GetStrong, email, "Send code", 6-digit code, "Log in", "Trouble logging in?" (an email draft) | opening the app |
| *(no name yet)* | `NameFirst.svelte` | — | "What should friends call you?", pre-filled with the start of the email; "Continue" or "Later" (not asked again on that phone) | right after the first login |
| `#/` | `Week.svelte` | My week | **Top** (`Me.svelte`): "Welcome back, name", my picture small on the right (tap: full screen with the mantra), the line of the day (centered, gold quotation mark; its own line on 24, 25 and 31 December, 1 January and Easter Sunday). **First time:** `Welcome.svelte` card. **Without a block:** the program card (`CycleCard.svelte`): name, goal, pencil → `#/program`, the phases to choose from → `#/editor/<phase>`, then "Custom" (any time; the names of those done) → `#/editor/custom`, "End training program". **Without a program:** "No training program yet" → `#/program`. **During a block:** dark card: "Winter · Send my 7C project" (the program name → `#/program`; the goal on one line, cut with "…", a tap shows it whole), pencil "Edit week" → `#/editor` (in the deload week too: "Edit deload week", only that week, without "End block"), the phase name with "i" (`BlockGuide.svelte`) and "Week n of m" on the right (deload week: "Deload" with an "i" for its sentence, and "After power" on the right), "Trained this week", the minutes done big "1 h 30 of 2 h 30" with a few words on the right ("On schedule", "1 h 05 behind"…), 7 little bars (one per day, each a seventh of the week's time; green, yellow when behind) with the days' letters under them from day 1, today in bold, and "2 exercises left" (skipped ones leave the totals). Then "Auto-plan week" (a new plan on each tap, from the block's tips: `coach-core/src/autoplan.ts`) and a trophy → `#/achievement`. Then the exercises, each an `ItemCard.svelte` with a grip on the right to drag it to another day or place (while it moves, or when the grip is tapped, 7 day squares come up at the bottom to drop it on; then the card is brought into view, and "Moved to Saturday · Undo" shows 6 s above the tab bar, also "Week planned · Undo" after Auto-plan; a done one takes its date along, and can't go to a later day: "Not yet: Friday hasn’t come" shows there instead): "Not planned" on top (while some are), then the 7 days in the week's order ("Friday 11 Dec", "Today" tag in a running week, minutes per day; "Rest" when empty, hidden while a card is dragged over it). At the bottom "Finish week" → `#/review` (in the deload week: "Finish deload week", confirmed in the page). **Weeks of 7 days:** before day 8, "Finish week" is greyed while something isn't logged ("Log or skip every exercise to finish before Monday" under it); after "Start week n" early, or for a block to come, the next week shows at once: "Starts Monday" and "Week 2 starts Monday 21 December" at the bottom, Auto-plan, moves and Edit week work, cards can't be ticked (unlogged ones open to read); late (days 8–14) the card's headline is "Week 1 is over." with its progress, "Finish by Sunday 20" in pink and "4 not logged", "Finish week 1" under the card (with something not logged: "4 exercises aren’t logged. Finish week 1 and count them as skipped?" in the page), then "Past week · 11–17 Dec" and the days (no Auto-plan or trophy); inactive (past day 14) the card says "Stopped in week 2", "It’s been a while." and "Restart Strength" under it ("Start again from week 1, today." or "…from Monday." / "…on Monday.": the block's weekday nearest today) | the tab |
| `#/review` | `Review.svelte` | — | The week's stats, "Notes and session comments", next week's target for each exercise (adjustable), "Start week n" / "Next: your deload week" / "Start deload week" | "Finish week" |
| `#/editor/<phase>` | `Editor.svelte` | — | **New block:** the start date (fixed, as "Monday 21 December" with an "i", when it keeps the rhythm of the block before: within 14 days of its last week); the phase (only open ones: repeat or go forward, never back; "Custom" always: no protocol, an empty list, "Name of the block", "Copy my last block" while empty), the totals "7 a week · 4 h 50 · about 41 min per day" on one line, "Use the protocol" / "Copy my last block" / "Start from an empty block", weeks, start ("Today · Friday", "Monday · 21 December" chosen in advance, "Other day" with a date field; "Every week and block starts on a Monday." under them), climbing sessions per week, the exercises (swap, also in a running week unless logged; add from a list with `ExercisePicker.svelte`, remove (always asks first, in the card), numbers with `SetFields.svelte`, the last time with `LastTime.svelte`, repeaters for recommended hangs), "Start block" | the program card |
| `#/editor` | `Editor.svelte` | — | **Edit week:** the same list for the current week, "Save this week"; at the bottom the delete actions (`Danger.svelte`). In a custom block: "Name of the block" on top. In the deload week: "Edit deload week", "Only this week: keep it light.", no "End block" | pencil on the home card |
| `#/program` | `Program.svelte` | — | "Training program" or "New training program": name, final goal, "What are you training for?" (bouldering / sport / Mix), the blocks so far, Excel export, "End training program", "Delete training program" | home card, goal |
| `#/logbook` | `Logbook.svelte` | LogBook | Tabs "Calendar" and "Training programs"; a month calendar of logged sessions (`LogEntry.svelte`) and achievements (`Achieved.svelte`) | the tab |
| `#/logbook/programs` | `Logbook.svelte` | LogBook | Every training program and its blocks → a past block; Excel export (`ExportButton.svelte`) | LogBook tab |
| `#/logbook/block/<id>[/<week>]` | `PastBlock.svelte` | — | One block week by week: what was planned and logged, comments, "Achievements in this block" | LogBook, Stokes |
| `#/exercises` | `Exercises.svelte` | Exercises | Tabs "My exercises" / "GetStrong" / "Community"; search; colour legend (`Legend.svelte`); "Made by me", "Saved from GetStrong"; "+ New exercise"; a tap opens details (`ExerciseInfo.svelte`) | the tab |
| `#/exercises/app` | `Exercises.svelte` | Exercises | The recommended exercises; keep one in my exercises, or make my own version → `#/exercise/new/<id>` | "Find exercises to add" |
| `#/exercises/community` | `Exercises.svelte` | Exercises | Exercises made by friends and public climbers, with who made them (→ their page) and "n climbers do this" | tab |
| `#/exercise/<id>`, `#/exercise/new`, `#/exercise/new/<recommended id>` | `ExerciseForm.svelte` | — | Name, "What do you track?" (six ticks in two rows: sets, reps, edge size, time, weight, distance; grip with edge size; "Each side" with sets), "What does it train?" (Climbing, with bouldering or rope, and body parts), icon (its colour follows the body part), description, image; "Save"; "Delete exercise" asks first in the page | Exercises, an exercise card |
| `#/friends` | `Friends.svelte` | Friends | Tabs "Feed" / "Friends" / "Stokes". **Feed:** one card per person per day, picture and name first, exercises as small rows; a tap shows the result, note, fist bumps and comments (`Comments.svelte`, `FistBump.svelte`). Can't load: "Couldn’t load your feed. Are you online?" and "Try again" | the tab |
| `#/friends/find` | `FindPeople.svelte` | Find climbers | One box: empty, public climbers A–Z; letters, anyone whose name or a word of it starts with them (private ones with a lock); a whole email address. More as you scroll. "+ Add" or "✓ Friend" on each | "Find climbers" on Friends |
| `#/friends/list` | `Friends.svelte` → `FriendList.svelte` | Friends | "Find climbers" button; friend requests (accept / decline, `FriendButtons.svelte`); my friends; requests sent; blocked | tab, "Find friends" |
| `#/friends/stokes` | `Friends.svelte` → `StokeList.svelte` | Friends | Fist bumps and comments I got; new ones on a pale yellow card; "Show older" | tab, red dot |
| `#/person/<id>` | `Person.svelte` | — | Their picture (tap: full screen with the mantra), name, a small "✓ Friend" tag under it (other relations: their buttons on a row under the header), mantra, their current week as on their home page ("Not planned", then the 7 days with their dates and "Today" in a running week, time per day, "Rest"; a week that is over and not finished: "Week 1 ended 4 days ago · 11–17 Dec" with a clock in a pale red band above the days; one list before anything is planned) and "How to" on the first session of each exercise, "Achievements", and under "More": "Remove friend" and "Block", each asking first in the page | Feed, Friends, Community, comments, reports |
| `#/profile` | `Profile.svelte` | Profile | My picture with a pencil → `#/picture`, my mantra (tap to write), "My name", "Who can see my training?" Private / Public (asks first), "My achievements" "+ Add" → `#/achievement`, then **Help and contact** (`Contact.svelte`): Report a problem, Share your thoughts, Reported problems (founder only, with a count), Support GetStrong; then **Account** (`Account.svelte`): download my data, log out, delete my account (type DELETE) | the tab |
| `#/picture` | `Picture.svelte` | — | "My picture": use my own photo, Woman / Man, 15 drawn characters, hair colours, skin, hairstyles or beards, the mantra; "Save" | Profile picture, home picture |
| `#/achievement` | `AchievementForm.svelte` | — | "New achievement": name, grade, style, type, date, note; "Save" | home trophy, Profile "+ Add" |
| `#/report` | `Report.svelte` | — | "Report a problem": what went wrong, where, what you expected, how often, up to 3 screenshots (the "+ Add" tile, or paste or drop one anywhere on the page; "or paste one (⌘V), or drag it here" next to it, on computers only), what the app adds; "Your reports" with status and answers | Profile, Share your thoughts |
| `#/reports` | `Reports.svelte` | — | Founder only: everyone's reports, phone and app details, status, answer, "Show older" | Profile (founder) |
| `#/numbers` | `Numbers.svelte` | — | For the founder only (others: "Only the owner sees this page."). "Live, without your 2 accounts." 4 tiles (invited, signed up · %, opened today, opened this week), "From invitation to training" (bars), "Each day" (30 columns: opened, darker who did something; a tap shows the day), "Training and friends", "Buttons" (taps · people · this week), "Screens opened". From `owner_numbers()` | "Numbers" in Profile → Help and contact (founder only) |
| `#/message` | `Message.svelte` | — | "Share your thoughts": a topic and a message, emailed to the owner | Profile |
| any other | `Week.svelte` | My week | Unknown routes show the home page | — |

**Over every screen:** `Update.svelte` shows "Update" when a newer version is live.

## 3. Shared parts: change one, these screens change

| Part | What it is | Used in |
|---|---|---|
| `Nav.svelte` | The bottom bar with the red dot | Week, Logbook, Exercises, Friends, Profile |
| `Avatar.svelte` | A picture: drawn character or photo | Me, Friends (Feed, list), FriendList, Person, Profile, Picture, Comments |
| `Mantra.svelte` | The line under a picture, editable on my own | Person, Profile |
| `ExerciseIcon.svelte` | The round coloured exercise icon (colour from `look.ts`) | Week cards, Editor, ExerciseForm, ExercisePicker, Exercises, Friends, LogEntry, StokeList, Person, Profile, Program, Review, Achieved |
| `ExerciseInfo.svelte` | An exercise's details on tap | ItemCard, Editor, Exercises, Person |
| `ItemCard.svelte` | One exercise of my week (a grip on the right when it can be dragged): why an adaptive target changed ("+1 kg since last week (RPE 8)", `reasonText` in `values.ts`), RPE (a tap logs it and the card stays open, with what the number means in one line under a thin line marked under the tapped number ("Hard: about 2 reps left."), without the number, shrunk to fit: `fit-line.ts`), the last log with an RPE (`LastTime.svelte`: "Last log  17 Dec  4×3 +21kg  RPE 8"), numbers (`SetFields.svelte`), flexibility (timed in minutes, not cardio: `asksFlexibility` in `values.ts`), all saved by themselves (no Save button; "Saved" shows a moment), skip (and "Undo skip"), comments. Not logged yet: numbers, a note or a day typed are a draft on this phone ("Not logged yet" under the name, also after a reload), not done, until the circle or an RPE logs them; Skip drops them (owner, 2026-12-21). Climbing sessions: "Time & note" opens the minutes. Not adaptive: a tap on the circle logs the target (or the draft) as done, and the RPE is "(optional)" when opened. Adaptive: the circle of an open card says "Adaptive exercises require an RPE" in a small red line. Planned for a later day: the circle (or an RPE) says "Not yet: planned for Saturday" the same way, and nothing is logged. Done is logged on the planned day; only "Not planned" ones have a "Day" field, from the week's first day ("Pick a day from Monday 14 December" in the small red line otherwise) | Week |
| `SetFields.svelte` | The numbers of an exercise, to plan or to log: sets, number or "Max set", one line or one per set, left and right apart, units, rest. `NumberField.svelte` is one box, with + / − for weight | Week, editor, review |
| `Aim.svelte` | "Aim: RPE 9–10", from the block: hangs and weighted pull-ups, not in the deload week | ItemCard, Editor |
| `LastTime.svelte` | The last time I did an exercise, in one line: date, numbers, RPE | Week, editor |
| `Comments.svelte` + `FistBump.svelte` | Comments and fist bumps on a log or achievement | ItemCard, Friends, Person, Profile, LogEntry, Achieved, StokeList |
| `Danger.svelte` | Red actions that can't be undone, each asking "Yes, …" in the page | CycleCard, Editor, Program, Person |
| `BlockGuide.svelte` | The "i" next to a phase: what the block is for, how it should feel, how to plan the week | Week, Editor |
| `Icon.svelte` | A line icon from `icons.ts` | most screens |
| `DeleteAchievement.svelte` | A bin icon on an achievement: "Delete" or "Keep", in the page | Profile, Achieved |
| `ExercisePicker.svelte` | The list to add an exercise to a block | Editor |
| `ExportButton.svelte` | Excel export of a training program | Logbook, Program |

## 4. Seeing a screen

- **Demo with made-up people:** `npm run demo` (needs the local database and the dev server: `CLAUDE.md` Commands).
- **A screenshot on a phone size:** a throwaway script in `e2e/` (delete it after), using the iPhone 13 device of Playwright, `signUpWithBlock()` from `e2e/helpers.ts`, then `page.goto('/#/…')` and `page.screenshot()`. Run it with `node --experimental-strip-types`.
- **Comparing designs:** inject a few CSS variants with `page.addStyleTag()` and show them side by side before changing the code (`design.md` §6).
