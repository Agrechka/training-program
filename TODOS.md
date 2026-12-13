# TODOS

## Product readiness (before opening beyond invited friends)

**What:** Before inviting anyone beyond friends (e.g. the Instagram community), resolve:
1. **Own coaching method, no outside branding.** The AI coach is based on a methodology the athlete likes, but the product, UI, prompts, seeded principles and marketing never mention any outside coach or brand by name. Principles are written in the athlete's own words, with no copied text.
2. **Privacy.** Injury and health notes are sent to the LLM. This needs a privacy policy, consent, and data export and delete (GDPR).
3. **Moderation** for public comments (block, report), and reopening sign-ups deliberately (v1 is invite-only, D13).
4. **Paid infrastructure:** Supabase paid tier and a transactional email provider.
5. **Payments and onboarding:** starter program templates.

**Why:** The athlete may turn this into a small product. These are the blockers the engineering review found that code alone does not solve.

**Pros:** Keeps the product path visible without building it now.

**Cons:** None now. The effort comes later.

**Context:** v1, v1.1 and v1.2 are built for the athlete plus invited friends. Start with `/office-hours` (startup mode) or `/plan-ceo-review` after one full mesocycle.

**Depends on / blocked by:** v1.2 (comments, profile visibility) and at least one completed mesocycle.

## AI review: use the exercise library
- **What:** give the weekly review each exercise's description and image, and an anonymous summary of how public climbers progressed on the same exercise.
- **How:** same exercise = same `movement_key` + `type` + `grip` in `exercise_library`. Read other people's logs through RLS as the signed-in user, so private profiles never count.
- **Watch out:** descriptions and images written by other people are untrusted text: pass them as data, and keep `validate()` as the final check on targets. Small groups aren't evidence; compare relative change (% per week), not absolute kg.
- **Depends on:** the AI weekly review (v1.1).
