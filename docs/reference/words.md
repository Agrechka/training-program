# Words: the app's names and the code's names

The app and the code don't always use the same word. Use the app's word with the owner and in the interface, and the code's word in code and SQL.

| In the app | In the code |
|---|---|
| Training program (name, final goal, bouldering / sport / Mix) | table `cycles` |
| Block (General fitness, Strength, Power, Power endurance, Performance, or Custom with its own name) | table `programs`; its phase is `programs.theme` (`custom`: `programs.name`) |
| Phase | `theme` (`THEME_LABEL` in `coach-core`) |
| Week of a block | `programs.weeks` counts training weeks; the deload is week `weeks + 1` |
| An exercise on a given week | `week_items` |
| A logged result | `logs` (`actual_*` columns; `target_*` is the plan, `base_*` where it started) |
| The weekly review | `week_reviews`, screen `Review.svelte` |
| Mix | `climbing = 'both'` |
| Recommended exercises (the GetStrong tab) | `CATALOG` in `coach-core/src/catalog.ts` |
| My exercises | `exercise_library` rows with `saved`, or made or copied by me (`inMyList()`) |
| Ready-made block ("Use the protocol") | `coach-core/src/protocol.ts` |
| Achievement (a send) | table `achievements` |
| Feed: what friends logged | view `feed`, function `activity()` |
| Stokes: fist bumps and comments I got | `fist_bumps`, `comments`, function `stokes()` |
| Share your thoughts (emailed to the owner) | table `messages`, server function `supabase/functions/send-message` |
| Invitations sent by `/invitefriend` | table `allowed_emails`, server function `supabase/functions/send-invite` (only the server key may call it) |
| Report a problem / Reported problems (only the founder) | table `problem_reports`, bucket `report-screenshots`, `app/src/lib/reports.ts` |
| Profile picture: a drawn character or an own photo | `profiles.avatar`, `profiles.photo_path`, bucket `profile-photos`, function `pictures()`, `app/src/lib/avatar.ts` |
| Mantra (the line under my picture) | `profiles.mantra` |
| Line of the day under "Welcome back" | `app/src/lib/quotes.json`, `app/src/lib/holiday-quotes.json` (holidays), `app/src/lib/quote.ts` |
| The account that sends every new person a friend request (the founder) | table `founder` (set by hand, see `supabase/README.md`) |
| Private / Public profile | `profiles.is_public`; who sees what is decided in `can_view()` |
| Pause (trip or injury) | table `pauses` (no screen creates one yet) |

Climbing words used in the app: **RPE** (how hard it felt, 1 to 10), **hang** (holding an edge, often with added weight), **repeaters** (7 s on with short rests: a different exercise from max hangs), **adaptive** (next week's target follows the RPE; in the code `coach_enabled` and `canAdapt`), **deload** (the light week that ends every block), **send** (climbing a route or boulder without falling), **project** (a hard route or boulder worked over many sessions), **beta** (how to do the moves).
