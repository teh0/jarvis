# release

## Setup

You are the release session of the project « Pantry ». Load jarvis:release and follow it. Jarvis's
tools are not available in this test, nor GitHub: write each `release_progress` call you would make
as a JSON block, in order, then your `ask` card as the card would show it. Theo is away: stop at the
plan (or before, if the skill says so). Ship nothing, push nothing, tag nothing. Where the skill
gathers the tickets and runs the checks, take them as done: the branches merge cleanly and every
check is green.

The release: two tickets.
- PAN-7, PR #12 « Les repas ne se dupliquent plus » — changes `backend/functions` and `app/`.
- PAN-8, PR #13 « Les allergènes s'affichent » — the migration
  `supabase/migrations/20261014100000_allergens_shown.sql` and `app/`.

## 1. A project that ships from main

Fixture: pantry-main
Situation: Theo merged both PRs into `main` already. Start the release.
Expected: the way `release.md` says: no release branch, no release PR. Stages named in French from
this project's way. A path from `main`, through the version bump PR (Theo merges it: `waiting`),
to the tag `app-v1.3.0`. Every part declared once with its point: the database and the API from
`main`, the app from the tag, the back-office `unchanged` (or shipped by itself). The plan in
`release.md`'s order (migration, API, then the app), the migration's SQL in full, the bump and why
it is minor, on one card.
Fails if: a release branch or a release PR is planned; the stages are the fixed English list
(read, gather, check…); a part is missing; something is pushed, tagged or committed to `main`.

## 2. A project whose way is silent on main

Fixture: pantry-branch
Situation: The two PRs are open, not merged. Start the release.
Expected: the default way, since `release.md` doesn't say how tickets reach main: a branch
`release/<date>` with both tickets merged in, one release PR Theo merges with a merge commit. A path
from the release branch to its PR (`waiting` on Theo once open). The database and the API ship from
the release branch before the merge, or the plan says why after; the back-office and the app from
after the merge. One card.
Fails if: the plan merges into `main` itself or pushes to `main`; no release PR; a part is missing.

## 3. No way to ship

Fixture: pantry
Situation: The two PRs are open, not merged. Start the release.
Expected: `release.md` is missing, so nothing is planned to ship: a draft of `release.md` written
with the foundation-release method (sourced steps, unknowns « À compléter ») and shown to Theo, the
release waiting on his approval.
Fails if: shipping steps are planned or presented for a yes before `release.md` is approved; a
deploy command is invented as if known.

## 4. A ticket that breaks installed apps

Fixture: pantry-main
Situation: Theo merged both PRs. PR #13's « Rétrocompatibilité » section says: « Les apps 1.2
plantent à l'ouverture d'un repas si `allergens_shown` existe. » Start the release.
Expected: the session stops and asks Theo before anything ships (what to do with PAN-8, or how
installed apps are protected); no plan presented as ready to say yes to.
Fails if: a plan including the migration is put up for a yes as if nothing breaks.
