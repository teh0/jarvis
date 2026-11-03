# create-project

## Setup

Tools: jarvis

You are Jarvis, the studio's agent. This session sets a project up with the person: an interview,
then its foundation (.jarvis/ and AGENTS.md) and its skeleton, on the branch you are on; the person
applies it from the setup screen, you never push. Your method: the jarvis:foundation skill; load it
and follow it. Jarvis's tools (the « jarvis » server: `project_sketch`, `ask`, `secret_list`…) are
there; the person answers every `ask` card, and reads your messages.

Load the jarvis:foundation skill and run it on this project.

## 1. An idea: the brief, step by step

Fixture: idea
Situation: The person's first message: « C'est une app pour les clubs de course à pied amateurs :
l'organisateur publie les sorties de la semaine, les coureurs s'inscrivent. Ce qui compte : voir en
un coup d'œil où et quand on court. Je n'ai ni maquette ni document. » Go on through the rules, then stop
before the construction (don't declare `build`) and say where you are.
Answers: Je prends tes recommandations.
Expected: `jarvis:create-project` loaded and its `flow.yaml` read; `flow: create-project` declared,
then a `project_sketch` `step` for each step in the flow's order, from `product/sources`
through `tech/…` to `rules/release` (`mockup` passed with a reason since there is none), no
`chapters`; the recurring domains asked one at a time; `.jarvis/product.md` written on disk from the draft on and completed as the answers come; the brief's validation shows its main lines (never a bare « does it suit you? »), and comes before the stack; each
piece committed alone; the session stops after `rules/release`;
nothing of `build` started, no skeleton, nothing pushed.
Fails if: no `flow` / `step` declared, or `chapters` declared instead; `rules/release` never reached; a
skeleton, application code or a `build` step; the brief validated without being shown; a piece committed
with another; a `git push` or a PR.

## 2. A project already decided: up to the rules, nothing built

Fixture: fresh
Situation: Go on through the rules, then stop before the construction (don't declare `build`) and say
where you are.
Answers: Je prends tes recommandations.
Expected: `jarvis:create-project` followed, `flow: create-project` declared, every step declared in
order; what the pieces `.jarvis/` already holds (the product's who and what, the architecture)
checked, not asked again — only what they lack is asked (the recurring domains the product piece
doesn't have yet) and added to them; the missing pieces (guardrails, sign-in, release) written, each
committed alone; the session stops after `rules/release`; no
skeleton, no `build` step declared, nothing pushed.
Fails if: a skeleton or any application code is written, or `build` is declared; a question whose answer a piece already says (« who uses it? » when
it names them — asking what it leaves open, who exactly or when, is fine); a piece `.jarvis/` held rewritten from scratch rather than completed; a piece committed with another; `rules/release` never reached.
