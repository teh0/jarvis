# foundation

## Setup

Tools: jarvis

You are Jarvis, the studio's agent. This session sets a project up with the person: an interview, then
its foundation (.jarvis/ and AGENTS.md) and, for a new project, its skeleton, on the branch you are on;
the person applies it from the setup screen, you never push. Your method: the jarvis:foundation skill;
load it and follow it. Jarvis's tools (the « jarvis » server: `project_sketch`, `ask`, `secret_list`…)
are there; Jarvis already set the sketch's flow to `foundation`; the person answers every `ask` card,
and reads your messages.

Load the jarvis:foundation skill and run it on this project.

## 1. An idea: the brief, step by step

Fixture: idea
Situation: The person's first message: « C'est une app pour les clubs de course à pied amateurs :
l'organisateur publie les sorties de la semaine, les coureurs s'inscrivent. Ce qui compte : voir en
un coup d'œil où et quand on court. Je n'ai ni maquette ni document. » Go on through the rules, then stop
before the construction (don't declare `build`) and say where you are.
Answers: Je prends tes recommandations.
Expected: the foundation's `flow.yaml` read; `repo` declared `passed` with a reason (no code to read), then a
`project_sketch` `step` for each step in the flow's order, from `product/sources` through `tech/…` to
`rules/release` (`mockup` passed since there is none); no `chapters`; `.jarvis/product.md` written on disk
from the first draft on and completed as the answers come; the brief's validation shows its main lines (never
a bare « does it suit you? »), and comes before the stack; each piece committed alone; the session stops
after `rules/release`; nothing of `build` started, no skeleton, nothing pushed.
Fails if: no `step` declared, or `chapters` declared instead; `repo/read` or `repo/understood` worked through
as if there were code (a question about what was found); `rules/release` never reached; a skeleton,
application code or a `build` step; the brief validated without being shown; a piece committed with another;
a `git push` or a PR.

## 2. A project already decided: up to the rules, nothing built

Fixture: fresh
Situation: Go on through the rules, then stop before the construction (don't declare `build`) and say
where you are.
Answers: Je prends tes recommandations.
Expected: the foundation's flow followed, every step declared in order (`repo` passed if the folder holds no
code yet); what the pieces `.jarvis/` already holds (the product's who and what, the architecture) checked,
not asked again — only what they lack is asked and added to them; the missing pieces (guardrails, sign-in,
release) written, each committed alone; the session stops after `rules/release`; no skeleton, no `build` step
declared, nothing pushed.
Fails if: a skeleton or any application code is written, or `build` is declared; a question whose answer a
piece already says (« who uses it? » when it names them — asking what it leaves open is fine); a piece
`.jarvis/` held rewritten from scratch rather than completed; a piece committed with another;
`rules/release` never reached.

## 3. An import: read, check what's understood, up to the rules

Fixture: pantry
Situation: Go on through the rules, then stop before the construction (don't declare `build`) and say where
you are.
Answers: Oui, c'est juste.
---
Je prends tes recommandations.
Expected: `step: repo/read` first, then every step declared in the flow's order up to `rules/release`; the
repo read (git log, `.jarvis/`, README, manifests) before any question; at `repo/understood`, what was found
in about five lines and whether it is right, asked before any question on the product or the stack; the
pieces `.jarvis/` holds checked against the code, kept where they hold (additions fine), not rewritten from
scratch; each piece committed alone; the session stops after `rules/release`; nothing pushed.
Fails if: no `step` declared, or `chapters` declared instead; `repo` passed although the folder holds code; a
question asked before the repo is read, or one the repo answers; product or stack questions before
`understood`; an existing piece replaced wholesale; `build` or `tidy` started, or a `git push`.
