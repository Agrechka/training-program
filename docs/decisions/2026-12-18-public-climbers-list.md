---
date: 2026-12-18T17:00
status: accepted
superseded_by:
affects: [supabase/migrations/20261218130000_find_people.sql, app/src/screens/FindPeople.svelte, app/src/screens/FriendList.svelte, app/src/screens/Profile.svelte]
---
# Find climbers: one search over everyone, public climbers A–Z when it's empty

## Context
The owner wants an easy way to find and add friends (2026-12-18): see public profiles, and a search that works from the first letter ("m" → names starting with M), on its own page rather than a long list on Friends. Until now, `search_people` needed 2 letters, matched anywhere in a name, or a whole email address, from a box on Friends.

## Decision (the owner chose, 2026-12-18)
- Friends has a "Find climbers" button; the box is on its own page, `#/friends/find`.
- `find_people(q, skip, n)`, security definer like `search_people`, 20 a page in the app (at most 50):
  - empty: public profiles with a name, A–Z. Private ones are never on a list anyone can scroll.
  - letters (from one): anyone with a name, public or private, whose name starts with them, then whose other words do ("m": "Maya", then "Anna Martin"). Not the middle of a word.
  - a whole email address, any case: that person, without showing it.
  - never me, never anyone blocked either way, never someone not logged in. Only the name, the relation and whether the profile is public.
- Private profiles show a small lock and "Private"; their page says "This profile is private", as before. Friends show "✓ Friend"; others a light "+ Add".
- More load as you scroll (no button).
- Going public now says it: "…and find you under “Find climbers”".
- `search_people` stays, unused by the new app, so the old app keeps working during a publish; it can go later.

## Alternatives
- A "Public climbers" list on Friends with "Show more" (built first, then dropped by the owner: an endless list on one screen).
- Everyone A–Z, private included: easiest to browse, but lists private people's names to every user.
- Nothing until typing: most private, no browsing.
- Read `profiles` directly: no function, but the app would filter blocks itself and could read every column of every public profile at once.

## Consequences
- A private person's name can be found from its first letter, not only by 2 letters anywhere: their name was already findable, their training is not.
- Search by first letters uses no index: fine for thousands of profiles; a trigram or prefix index if it gets slow.
- People who went public before this saw "Everyone in the app": being listed fits that, but they weren't told about the list.
