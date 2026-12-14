# GetStrong: status

Last updated: 2026-12-14

## Where it stands

**Live, invite-only.** Training programs with blocks, ready-made plans for each phase and climbing style, weekly planning by day, logging (also offline), next-week suggestions, LogBook, achievements, exercise library with photos, friends, comments, blocking, public or private profiles, Excel export, data download, account deletion.

**Ready for:** invited friends. **Not ready for:** the public. See below.

## Before opening to everyone

In this order. Nothing here is built unless marked ✅.

### 1. A short privacy page
Decided by the owner on 2026-12-13: no consent step and no separate health consent, because the app doesn't ask for medical information.
- One short page, linked from the login screen and Profile: who makes the app, what is stored and why, who can see it, who else handles it (Supabase, Brevo for login emails, GitHub Pages), how to download or delete it, how long backups are kept, and a contact address. A first draft was discussed in chat. Check every sentence against the app before it goes in.
- A small line under the note field: "No need to share medical details".
- Delete people who asked to be erased from the backups too.
- ✅ Download my data. ✅ Delete my account.
- **Owner:** choose the contact address and how long backups are kept. Before opening to the public, have someone qualified check the page, the choice to skip consent, and whether a minimum age is needed.

### 2. From invited people to anyone
Today `before_user_created_hook` refuses any email that isn't in `allowed_emails`.
- Replace the list with open sign-up, or first a waiting list that lets in small groups.
- Protect sign-up from bots: captcha, and limits on codes per person and per hour.
- ✅ The owner sends new people a friend request, which they accept or decline. No longer an automatic friend.
- With many people, the owner's "Requests sent" list fills up with everyone who hasn't answered: hide or group those.
- Change the texts that mention invitations: the sign-up refusal, "Delete my account", and `/invitefriend`.
- Login emails: check the daily limit of the Brevo plan, and send from an own domain so they don't land in spam.
- Move Supabase to the paid plan, for daily backups and no pausing. Worth doing as soon as others rely on the app.

### 3. Reporting and safety
- Report a person, comment, photo or exercise. A place for the owner to see reports, and to remove content or an account.
- Terms of use: training advice is not medical advice, at your own risk.
- ✅ Blocking. ✅ Unique names (but look-alike spellings are still possible).

## Donations (idea)
- A discreet "Support GetStrong" link at the bottom of Profile, opening an outside page. The app never handles card details.
- Keep it a gift: nothing in the app is unlocked by it, otherwise it becomes a sale with other rules.
- **Owner:** choose a service (for example Ko-fi, Buy Me a Coffee, PayPal or GitHub Sponsors; compare fees and what they show donors about you), create the account, and check how donations are taxed. Then it's a small change: one link.
- Can be done before opening to the public.

## Next features
- **Time of an exercise someone made:** counts as 1 min in the weekly plan, unless they typed minutes. Later an AI estimates it when the exercise is created (`coach-core/src/duration.ts`).
- **Swaps of an exercise someone made:** they use the tags the person chose. Later the AI that estimates the time also proposes the tags, and the person checks them.
- **Pause for a trip or injury.** The table and the rules for coming back exist, but nothing in the app creates a pause.
- **Dates of the whole training program.** `timeline.ts` calculates them, no screen shows them.
- **AI weekly review.** Not built. Reads the week and suggests changes; `validate.ts` keeps its numbers within `limits.ts`. Needs the owner's Claude API key, stored as a Supabase secret, and a limit on use. Add it to the privacy policy first: training notes would go to an AI provider.
  - Give it each exercise's description, and anonymous progress of public climbers on the same exercise. Read other people's logs as the signed-in user, so private profiles never count. Their texts are untrusted: pass them as data. Compare change in %, not kg; small groups aren't evidence.
- **Recently deleted:** undo deleting a block or program for 30 days.
- **Invite button** in the app for the owner, instead of `/invitefriend`.
- Notifications for friend requests and comments (the owner is fine without, for now).

## Open questions for the owner
- Hangs in Strength blocks: add 1 kg after RPE 7–8 (today), or only up to RPE 7 and hold at 8?
- The "i" texts about each block were written from general coaching knowledge. Do they match how you train?

## Known limits
- Not tried on a real iPhone: the Excel and data downloads. Not tried for real: the email draft of `/invitefriend`.
- Searching other climbers' exercises takes about 1.6 s with 500 people (local test, 2026-12-13). The count of climbers per exercise is the slow part. Many people at the same moment wasn't tested.
- In the Excel export, weeks that haven't started are a copy of the latest week, and dates assume 7 days per week from the block's start.
- The local test `social.spec.ts` once failed on the order of activities; probably the test database's clock after the Mac slept.

## Moving to getstrong.now

- ✅ The build works at any address (`VITE_BASE: ./`), tested at the old and new kind of path.
- Owner: verify the domain in GitHub (account settings, Pages), then add the DNS records at Porkbun.
- Then, with the owner's yes: set the custom domain on the repository, check HTTPS and the forwarding from the old address, set the site address in Supabase, and change the link in `/invitefriend` and `CLAUDE.md`.
- People log in again and re-add the app to their home screen. Open the old app online first, so offline entries are sent.
- Later: login emails from our own domain (Brevo, needs DNS records).
