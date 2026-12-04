# Where the design guard's rules come from

Not read at run time. Each rule of the design guard (`guard.md` and its templates in `guard/`) and the upstream rule
it comes from, so a change upstream (`node scripts/upstream.mjs`) finds the rule it touches. Upstream ids are those
of `skills/upstream.yaml`; « — » means ours. Read at `impeccable` 2ef15b9 and `taste-skill` 952435f (2026-12-04);
their licences beside this file, `LICENSE-impeccable` and `LICENSE-taste`.

| Our rule / section | Upstream | File | Upstream rule / section |
|---|---|---|---|
| Only what a pattern tells without a false alarm; the rest stays the review's | impeccable | `crates/live/assets/antipatterns.json` | the split between its static detector and its judged rules |
| `raw-colour`, `raw-radius`, `raw-font-size`, `raw-font`: a literal off the design system | impeccable | `crates/live/assets/antipatterns.json` | `design-system-color`, `design-system-radius`, `design-system-font-size`, `design-system-font`; ours: every literal fails, not only one off the scale |
| `raw-spacing`, `raw-size`, `raw-opacity`, `raw-shadow` | — | — | ours: the tokens hold them, so a screen never types one in |
| `sparkle` | — | — | ours, `slop.md` « Components and icons » |
| `gradient-text` | impeccable | `crates/live/assets/antipatterns.json` | `gradient-text` |
| `glow`: a coloured shadow with no offset; shadows stacked | impeccable | `crates/core/src/checks/rules.rs` | `dark-glow` (« a zero-offset chromatic halo »), `check_glow` |
| `bounce`: named bounce and elastic curves, a bezier past 1.1 or under -0.1 | impeccable | `crates/core/src/checks/rules.rs` | `bounce-easing`, `check_motion` (`BEZIER_RE`, the y bounds) |
| Comments skipped, strings read | — | — | ours |
| The allow-list: one hit, the person's reason, an entry that allows nothing fails | taste-skill | `skills/taste-skill/SKILL.md` | copy-lint « waived hit by hit, the brief as the reason » |
| In the project's own tests, run by any session | — | — | ours (`writing-skills` R9) |
