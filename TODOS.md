# GetStrong: status

Last updated: 2026-12-13

## Where it stands

**Live, invite-only.** Training programs with blocks, ready-made plans for each phase and climbing style, weekly planning by day, logging (also offline), next-week suggestions, LogBook, achievements, exercise library with photos, friends, comments, blocking, public or private profiles, Excel export, data download, account deletion.

**Ready for:** invited friends. **Not ready for:** the public. See below.

## Before opening to everyone

In this order. Nothing here is built unless marked ✅.

### 1. Privacy policy and consent
- A policy page in the app, readable before signing up: what is stored, why, where, for how long, who else handles it (Supabase, Brevo for login emails, GitHub Pages), people's rights, and how to contact the owner.
- A consent step at sign-up, with the date and the version of the policy saved. Existing users are asked at their next visit, and again when the policy changes in a way that matters.
- Separate, explicit consent for health information, because notes can mention injuries (strict rules in Europe).
- A minimum age.
- Say how long backups are kept, and delete people who asked to be erased from them too.
- Say that the owner starts as a friend and can see private training, for as long as that is true (see 2).
- ✅ Download my data. ✅ Delete my account.
- **Owner:** have someone qualified check the text. Decide the contact address and the minimum age. Discuss the wording in chat before it goes in the app.

### 2. From invited people to anyone
Today `before_user_created_hook` refuses any email that isn't in `allowed_emails`.
- Replace the list with open sign-up, or first a waiting list that lets in small groups.
- Protect sign-up from bots: captcha, and limits on codes per person and per hour.
- Make the owner a **suggested** friend instead of an automatic one: with strangers, seeing everyone's private training isn't appropriate.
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
