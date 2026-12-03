# Auditing a native screen

Part of `ui`: read when reviewing a finished native screen or app (a design review at the end of a ticket), not
when building one. A code-level audit against the platform's guide (`ios.md`, `android.md`, both for an app on
both), from the source (SwiftUI, Compose, Flutter); it documents, it doesn't fix. Taken from Impeccable's native
audit (Apache-2.0, `LICENSE-impeccable`).

## Five dimensions, scored 0 to 4

1. **Accessibility (VoiceOver, TalkBack).** Controls without a label or state; reading or focus order that
   jumps; fixed text sizes (points, dp) that defeat Dynamic Type or the font scale, layouts that clip at large
   sizes; targets under 44 pt / 48 dp or crammed; Reduce Motion / Remove animations ignored; text failing
   contrast in either theme. 0 unusable with a screen reader · 1 unlabelled controls, no scaling · 2 labels,
   but order or scaling breaks · 3 minor gaps · 4 labelled, ordered, scales cleanly, motion honoured.
2. **Performance.** Heavy work before the first frame; long lists not lazy (`List`, `LazyColumn`,
   `ListView.builder`); synchronous work in scroll or gesture paths; needless recompositions or rebuilds;
   full-size images decoded for thumbnails. 0 janky everywhere · 1 unvirtualised lists, slow launch · 2
   partial · 3 minor · 4 fast launch, smooth scroll.
3. **Appearance and theming.** Raw colours instead of semantic colours / colour roles / tokens; a partial
   scheme; dark missing, low-contrast or inverted; no dynamic-colour fallback (Android); hand-rolled glass or
   shadows where Liquid Glass, materials or tonal elevation are the system's. 0 hard-coded everything · 1
   minimal tokens · 2 tokens used unevenly · 3 minor · 4 semantic throughout, both themes first-class.
4. **Platform conformance (decides the verdict).** System gestures broken (edge-swipe back, predictive back);
   content under the notch, Dynamic Island, home indicator, status bar or keyboard; off-platform navigation (a
   burger, a custom tab bar, iOS idioms on Android or the reverse); web-shaped controls, custom switches,
   hover-only affordances; mixed icon sets; decorative patterns that fight the platform. 0 a web port · 1 three
   or four kinds of violation · 2 one or two noticeable · 3 subtle issues · 4 a fluent user trusts every screen.
5. **Adaptivity.** A phone layout stretched on a tablet instead of size classes / window size classes; landscape
   clipped or locked without reason; fields hidden by the keyboard; split view or multi-window breaking the
   layout; foldable postures ignored. 0 one size only · 1 landscape or tablet broken · 2 partial · 3 minor edge
   cases · 4 adapts across sizes, orientations and windows.

## The report

**Verdict first**: native or ported? Pass or fail, with the violations named.

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | ? | |
| 2 | Performance | ? | |
| 3 | Appearance and theming | ? | |
| 4 | Platform conformance | ? | |
| 5 | Adaptivity | ? | |
| | **Total** | **?/20** | 18–20 excellent · 14–17 good · 10–13 acceptable · 6–9 poor · 0–5 critical |

Then each finding, worst first:

- **[P0–P3] Name** — P0 blocks the task, P1 a guideline broken or real difficulty (fix before release), P2 an
  annoyance with a workaround, P3 polish.
- Where (screen, file, line) · Dimension · What it does to the person · The guideline it breaks · The fix.

Then the patterns (« raw colours in 15 screens »: a missing token, not 15 fixes), then what works and should stay.
Keep P3s few; verify each finding in the code before writing it; no finding without its impact.
