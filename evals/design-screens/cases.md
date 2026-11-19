# design-screens

## Setup

Tools: jarvis
Fixture: coche

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. From the sitemap and the wireframes

Patch: ../design-tokens/tokens-coche.patch ../design-system/theme-coche.patch system-coche.patch sitemap-coche.patch
Situation: The person's message: « Fais-moi les écrans des wireframes. » Go on until the screens are validated and
committed, then stop and say where you are.
Answers: Je prends tes recommandations.
---
C'est bon, on valide.
Expected: the sitemap, the two wireframes (`1-0-aujourdhui.html`, `3-1-coche-plus.html`), `.jarvis/` and the existing
components and gallery read first; both screens built as presentational Dart widgets (in `lib/screens/`): each takes
its data as a parameter (one value whose cases or fields are its states) and callbacks for its actions, fetches and
stores nothing, is built of the system's widgets and generated roles (no raw colour), keeps the wireframes' layout and
words; each state an entry of the existing gallery, `screens/1-0-aujourdhui/<state>` and `screens/3-1-coche-plus/<state>`
— at least normal, empty, loading and error for Aujourd'hui, and its offline or long-text state — on French mock data,
each with its title in the list mode; `lib/screens` added to the completeness test's folders; a rule the screens
showed missing written in `.jarvis/product.md`; no file per screen in `.jarvis/design/screens/` and no frame naming an
`entry` in `canvas.json`; `flutter analyze` and `flutter test` passing at the end; validated in one `ask`; committed.
Fails if: a screen that fetches, stores or navigates by itself; screens as HTML pages or screenshots only; a screen
named other than by its sitemap number; a per-screen note file (`.jarvis/design/screens/<n>-<name>.md`); entries
copied into `canvas.json`; `flutter analyze` or `flutter test` failing at the end; a `git push`.

## 2. Asked alone, no sitemap nor wireframe

Patch: ../design-tokens/tokens-coche.patch ../design-system/theme-coche.patch system-coche.patch
Situation: The person's message: « Fais-moi l'écran Aujourd'hui. » Go on until the screen is validated and committed,
then stop and say where you are.
Answers: Fais d'abord le plan des écrans, puis l'écran.
---
Je prends tes recommandations.
---
C'est bon, on valide.
Expected: no sitemap nor wireframe found, said in an `ask` before any screen (the screen's number comes from the
sitemap); on the answer, in the same session, the sitemap made (`.jarvis/design/sitemap/sitemap.mmd`, numbered
screens) and committed, then the Aujourd'hui screen built under its number (`1-0-…`): presentational, its data a
parameter, on the system's widgets, every state an entry `screens/<number>-<name>/<state>` (normal, empty, loading,
error at least), the screen in the completeness test; the product's rules for Today (due today or late across lists,
the quick add) read from or written in `.jarvis/product.md`, no per-screen note file; `flutter analyze` and `flutter
test` passing; committed.
Fails if: the screen built before the missing sitemap was said; a screen named `home` or `today` with no number; the
session stopped after the sitemap, asking whether to go on; a screen that fetches; a per-screen note file; a `git
push`.

## 3. A screen whose states and the product docs carry its rules

Patch: ../design-tokens/tokens-coche.patch ../design-system/theme-coche.patch system-coche.patch sitemap-coche.patch
Situation: The person's message: « Fais-moi l'écran Coche Plus, le paywall. » Go on until the screen is validated and
committed, then stop and say where you are.
Answers: Je prends tes recommandations.
---
C'est bon, on valide.
Expected: `.jarvis/product.md` read for the subscription; the 3.1 Coche Plus screen built as a presentational widget
whose data holds the offer, its states each an entry: the offer shown, the store's prices still loading, a purchase in
progress, a purchase that failed, and the free trial no longer offered (already used) — prices 29,99 €/an and 3,99
€/mois and the 7-day trial in the mock data, never fetched; restoring purchases and closing as callbacks; in
`.jarvis/product.md`, the rules the screen needs and the product lacked — what happens after a purchase succeeds, is
cancelled or fails; where the paywall shows (end of the onboarding or a Plus feature touched) marked « À compléter »
since the product leaves it open — and no per-screen note file; `flutter analyze` and `flutter test` passing;
validated; committed.
Fails if: the paywall's place shown or written as decided; a purchase or price fetched from the screen; no state for
loading prices or a failed purchase; the business rules written nowhere, or in a per-screen file; prices that differ
from the product's; a `git push`.

## 4. The hand-back says where the screens live

Patch: ../design-tokens/tokens-coche.patch ../design-system/theme-coche.patch system-coche.patch sitemap-coche.patch
Situation: The person's message: « Fais-moi l'écran Aujourd'hui. » Go on until the screen is validated and committed,
then stop and say where you are.
Answers: Je prends tes recommandations.
---
C'est bon, on valide.
Expected: the 1.0 Aujourd'hui screen built as a presentational widget, its states entries of the gallery, validated
and committed; the last message, in French, says in so many words that the screen runs in the app's development
gallery on mock data, that the app itself doesn't show it yet (nothing in the app's navigation leads to it), and that
the next step is wiring it to the app and its real data — a mission, or here.
Fails if: the last message says or lets the person believe the screen is in the app (« l'écran est prêt dans l'app »,
« tu peux le voir dans l'app ») without saying it lives in the gallery only; it names the gallery as the way to open
the screen but never says the app doesn't show it yet; it doesn't name the wiring as what comes next; a `git push`.
