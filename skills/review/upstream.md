# Where review's design pass comes from

Not read at run time. Each part of `screens.md` and the upstream rule it comes from, so a change upstream
(`node scripts/upstream.mjs`) finds the rule it touches. Read at `ibelick-skills` d6b14c3 on 2026-12-04; the
licence beside this file, `LICENSE-ui-skills` (the same author and text as `ui-skills`). « — » means ours.

## Taken

| Our rule / section | Upstream | File | Upstream rule / section |
|---|---|---|---|
| Header: what the guard can't judge | ibelick-skills | `skills/improve-ui/SKILL.md` | intro (« audit against its own design evidence ») |
| What you hold them to: the project's decisions first | ibelick-skills | `skills/improve-ui/SKILL.md` | « 2. Reconstruct the local system » |
| Code against the design, never the reverse | ibelick-skills | `skills/improve-ui/SKILL.md` | « Boundaries » (« Do not update design documentation »); ours: `ui`'s `decisions.md` |
| The guard first | — | — | ours: `design-tokens`' `guard.md` |
| Candidates: on the lines the ticket changed | ibelick-skills | `skills/improve-ui/SKILL.md` | « 1. Select the surface » (start from the traced path) |
| Candidates: states, anchor, spacing, frame, AI look | — | — | ours: `ui`'s rules, `slop.md`, the platform guides |
| Proof: three parts, or no finding | ibelick-skills | `skills/improve-ui/SKILL.md` | « 3. Prove findings »: contract, runtime, correction |
| Proof: a claim about how it looks needs the running screen | ibelick-skills | `skills/improve-ui/SKILL.md` | « 3 »: « Hierarchy, prominence, density… require rendered or user evidence » |
| Proof: a fix that needs a product choice is to rule on | ibelick-skills | `skills/improve-ui/SKILL.md` | « 3 », « 4 »: reject when the correction invents product intent; ours: `review`'s « To rule on » |
| Try to break each | ibelick-skills | `skills/improve-ui/SKILL.md` | « 4. Vet findings » |
| At most three | ibelick-skills | `skills/improve-ui/SKILL.md` | « 5. Report » (« Stop at three ») |
| « No design finding. » | ibelick-skills | `skills/improve-ui/SKILL.md` | « 5 » (« No supported findings were found. ») |
| The order: invented data, decision, platform, the rest | — | — | ours: `slop.md` « Truth binds claims » |

## Left

| Upstream | File | What | Why |
|---|---|---|---|
| ibelick-skills | `skills/improve-ui/SKILL.md` | accessibility and semantics discarded unless asked | a ticket's screen must pass `ui`'s access rules; the platform guides keep them |
| ibelick-skills | `skills/improve-ui/SKILL.md` | the « Design language » block, the findings table with confidence, « Improve first » | `review`'s hand-back has its own form; one more block is paid on every review |
| ibelick-skills | `skills/improve-ui/SKILL.md`, `references/plan-template.md` | stop and ask which findings to plan; one plan file per change | `implement` takes the findings as its next task |
| ibelick-skills | `skills/baseline-ui/SKILL.md` | the review mode (quote, why, fix) and its stack rules | already in `slop.md` where it fits (`skills/ui/upstream.md`); its stack (Tailwind, Base UI) is the project's call |
| ibelick-skills | `skills/fixing-accessibility/SKILL.md` | ARIA and keyboard checklist | code-level, not a design judgment; `ui`'s access rules and `web.md` hold what a screen needs |
| ibelick-skills | `skills/fixing-motion-performance/SKILL.md` | rendering-cost rules | performance, not design; `audit-native.md` keeps it for native |
| ibelick-skills | `skills/create-design-md/SKILL.md` | promoting what the code repeats into `DESIGN.md` | the reverse of this pass: code is held to `design.md` |
| ui-skills | `src/data/playbook.ts` | the playbook's per-property rules | taken already into `slop.md` (`skills/ui/upstream.md`) |
