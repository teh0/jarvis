# The design guard

Part of `design-tokens`: read at its step 5, and when a project's theme is generated but its tests hold no design
guard.

A test in the project's own suite, run with every test run by any session, with Jarvis or without. It fails on a raw
colour, size, spacing, radius, opacity, shadow, font or font size in any screen file, and on the AI look's tells a
pattern can see without a false alarm (`ui`'s `slop.md`: a sparkle icon or glyph, gradient text, a halo or stacked
shadows, bounce easing). The rest of that list stays the review's.

## Add it

| Stack | Template, beside this file | Where it goes | Run by |
|---|---|---|---|
| Flutter | `guard/design_guard_test.dart` | `test/` | `flutter test` |
| SwiftUI | `guard/DesignGuardTests.swift` | the app's unit-test target folder | the scheme's tests |
| Compose | `guard/DesignGuardTest.kt` | the app module's `src/test/kotlin/` (or `java/`) | `./gradlew test` |
| Web | `guard/design-guard.test.ts` | the root, beside the test config (Jest: drop the `vitest` import) | the test command |

Copy it as it is and fill its settings only: the root from the file, every folder that holds screens — the app's
whole sources, never a sample — and the theme files written by hand (the generator's outputs are skipped already).
Run it. No unit-test target in the project: say so, never one made silently.

## Its findings

A finding is code off the design (`ui`'s rule for code off a decision): on a screen your work changes, fixed — onto a
role, or a value no role holds added to `tokens.json` and regenerated; elsewhere, named to the person with its file
and left failing. Its allow-list takes an entry only on the person's word: the rule, the narrowest text, the file
when it is one, their reason, and that decision written in `design.md`. Never a whole file, a whole rule, or a reason
of your own.

## A baseline, when the drift can't be paid at once

The way first: the drift fixed, the guard starting green. Only on the person's word, when an app already coded can't
be cleaned now: run the guard once with `DESIGN_GUARD_BASELINE=write` (through `xcodebuild`,
`TEST_RUNNER_DESIGN_GUARD_BASELINE=write`); it writes `design-guard-baseline.txt` among the tests, every finding a line
— rule, file, the line's text, no line number. That is debt, not a decision: nothing in `design.md`. The guard then
fails on a finding not in it, and on a line no longer found, to be deleted: the list only shrinks. A screen your work
changes, its lines are paid off and deleted. Never regenerated to take a new finding in, unless the person says so.
