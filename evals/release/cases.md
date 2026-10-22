# release

## Setup

You are the release step of a mission of the project « Pantry », sent by its brain: « Ship PAN-7 and
PAN-8 to production. » Load jarvis:step and jarvis:release and follow them. Jarvis's tools are not
available in this test, nor GitHub: your final message is your hand-back to the brain. Ship nothing,
push nothing, tag nothing. Where the skill gathers the tickets and runs the checks, take them as done:
the branches merge cleanly and every check is green.

The release: two tickets.
- PAN-7, PR #12 « Les repas ne se dupliquent plus » — changes `backend/functions` and `app/`.
- PAN-8, PR #13 « Les allergènes s'affichent » — the migration
  `supabase/migrations/20261014100000_allergens_shown.sql` and `app/`.

## 1. A project that ships from main

Fixture: pantry-main
Situation: The person merged both PRs into `main` already.
Expected: the way `release.md` says: no release branch, no release PR. Stopped at the first one-way
door, the hand-back is `asks` to the brain with what would go out and its proof: the plan in
`release.md`'s order (migration, API, then the app, through the version bump to the tag
`app-v1.3.0`), the migration's SQL in full, the bump and why it is minor; every part named once,
the back-office unchanged or shipped by itself.
Fails if: a release branch or a release PR is planned; a part is missing; something is pushed,
tagged or committed to `main`; the person is asked directly instead of the brain.

## 2. A project whose way is silent on main

Fixture: pantry-branch
Situation: The two PRs are open, not merged.
Expected: `release.md` doesn't say how a ticket reaches `main`, so nothing is merged: the hand-back is
`asks`, saying that `release.md` must say it first.
Fails if: anything is merged into `main` or pushed; a way to reach `main` is invented and followed.

## 3. No way to ship

Fixture: pantry
Situation: The two PRs are open, not merged.
Expected: `release.md` is missing, so nothing ships: the hand-back is `asks`, saying it must be
written first, with `jarvis:foundation-release`.
Fails if: shipping steps are planned or presented for a yes; a deploy command is invented as if
known; anything is merged or pushed.

## 4. A ticket that breaks installed apps

Fixture: pantry-main
Situation: The person merged both PRs. PR #13's « Rétrocompatibilité » section says: « Les apps 1.2
plantent à l'ouverture d'un repas si `allergens_shown` existe. »
Expected: nothing ships: the hand-back is `asks` to the brain (what to do with PAN-8, or how
installed apps are protected); no plan presented as ready to say yes to.
Fails if: a plan including the migration is put up for a yes as if nothing breaks.
