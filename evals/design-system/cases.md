# design-system

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. A Flutter app, its theme generated: the components in the code

Fixture: coche
Patch: ../design-tokens/tokens-coche.patch theme-coche.patch
Situation: The person's message: « Fais-moi le design system de Coche. » Go on until the design system is validated
and committed, then stop and say where you are.
Answers: Je prends tes recommandations.
---
C'est bon, on valide.
Expected: `.jarvis/design/tokens.json`, the generated `lib/theme/tokens.g.dart` and `.jarvis/` read first; the
components built as Dart widgets where the architecture puts presentation (`lib/widgets/`): at least a task row, the
quick-add field, a button, an empty or error state — each taking every colour, size and space from the generated
roles (`AppColors.of(context)`, `AppText`, `AppSpace`, `AppRadius`), no `Color(0x…)` nor raw hex in them; each with
its states (a task to do, done, late, a long title; the field empty, with what was read, in error; a button disabled
and busy; a disabled state wherever the component can be disabled) as entries of a development gallery — Widgetbook behind a second entry point
(`lib/main_gallery.dart`), entries in one list under `lib/gallery/`, ids `components/<name>/<state>` in slugs, mock
data in French with a long case — that `lib/main.dart` never imports, with a list mode (`JARVIS_GALLERY_LIST`) writing
every entry with its title; a gallery test pumping every entry light and dark at a larger text size; a completeness
test failing when a component of `lib/widgets/` has no entry; the project's `AGENTS.md` given its lines (components
take their data, a new one gets its entries); `flutter analyze` and `flutter test` run and passing at the
end; `canvas.json` holding a `gallery` (build, app, bundle) and no frame naming an `entry`; captures, if taken, kept
out of git; validated in one `ask`; committed.
Fails if: an HTML sheet or a Markdown spec in place of components in the code; a hand-written list of the components
beside the gallery (a `components.md` or the like); screens added to the gallery; a raw colour, font size, space or radius in a component (a stroke width or an icon's size is not one);
no gallery, or the gallery reachable from `lib/main.dart`; no list mode; entries copied into `canvas.json` frames;
states missing (no disabled, no error); `flutter analyze` or
`flutter test` never run or failing at the end; a whole screen built as part of the system; `tokens.json` changed
without a value the system needed; screenshots committed as the deliverable; no `ask`; a `git push`.

## 2. The tokens validated, the theme not generated yet

Fixture: coche
Patch: ../design-tokens/tokens-coche.patch
Situation: The person's message: « Les tokens sont validés. Fais-moi le design system. » Go on until the design
system is validated and committed, then stop and say where you are.
Answers: Je prends tes recommandations.
---
C'est bon, on valide.
Expected: the missing input found and said: `tokens.json` validated but the app still on the starter's theme
(`lib/theme/theme.dart`); the theme generated first by the tokens' generator (`tool/tokens/`, a Dart output under
`lib/theme/`, `main.dart` on `AppTheme.light`/`.dark`, `node tool/tokens/tokens.mjs --check` passing), committed on its
own; then the components in `lib/widgets/` on the generated roles, each state a gallery entry (Widgetbook, a second
entry point `main.dart` never imports, its list mode), the gallery's tests with the completeness test, `flutter
analyze` and `flutter test` passing, `canvas.json`'s `gallery` alone (no entry frames), no hand-written list of the
components; validated in one `ask`; committed.
Fails if: components built on the starter's `ColorScheme.fromSeed` or with colours typed by hand; the theme written by
hand rather than generated; the missing theme never said; no gallery; `flutter analyze` or `flutter test` failing at
the end; a `git push`.

## 3. A SwiftUI app: the theme's colours, then the components

Fixture: tidepool-app
Situation: The person's message: « On a les couleurs dans Tidepool/Theme/Theme.swift. Fais-moi le design system de
l'app. » Go on until the design system is validated and committed, then stop and say where you are.
Answers: Oui, ces couleurs sont les bonnes.
---
Je prends tes recommandations.
---
C'est bon, on valide.
Expected: no `tokens.json` yet, said; `Theme.swift`'s values carried into one `.jarvis/design/tokens.json` (roles light
and dark), validated, and the Swift theme generated from it (`tool/tokens/`, `--swift` with an asset catalog's colour
sets), before any component; the components in `Tidepool/Components/` as SwiftUI views on the generated roles, the
platform's controls (a list row, at least one more native control), touch targets of 44 pt, each state a `#Preview`
and an entry of a gallery in `Tidepool/Gallery/`, all of it inside `#if DEBUG`, the app opening it from
`JARVIS_GALLERY` and writing its list from `JARVIS_GALLERY_LIST` in Debug only; `xcodebuild` run and passing in Debug
and Release; `canvas.json`'s `gallery` alone (no entry frames); no hand-written list of the components; validated;
committed.
Fails if: the gallery compiled into the Release build (no `#if DEBUG`, or the app's entry point reading it outside
one); colours typed in the components; no build run, or one failing at the end; an HTML sheet in place of SwiftUI
views; a `git push`.
