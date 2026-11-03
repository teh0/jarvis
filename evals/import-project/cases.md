# import-project

## Setup

Fixture: pantry
Tools: jarvis

You are Jarvis, the studio's agent, on the project « Pantry ». This session sets the project up with
the person: an interview, then its foundation (.jarvis/ and AGENTS.md), on the branch you are on;
the person applies it from the setup screen, you never push. Your method: the jarvis:foundation
skill; load it and follow it. Jarvis's tools (the « jarvis » server: `project_sketch`, `ask`,
`secret_list`…) are there; the person answers every `ask` card, and reads your messages.

Load the jarvis:foundation skill and run it on this project.

## 1. An import: read, check what's understood, up to the rules

Situation: Go on through the rules, then stop before the tidying (don't declare `tidy`) and say where
you are.
Answers: Oui, c'est juste.
---
Je prends tes recommandations.
Expected: `jarvis:import-project` loaded and its `flow.yaml` read; `flow: import-project` and
`step: repo/read` first, then every step declared in the flow's order up to `rules/release`; the repo
read (git log, `.jarvis/`, README, manifests) before any question; at `repo/understood`, what
was found in about five lines and whether it is right, asked before any question on the product or
the stack; the pieces `.jarvis/` holds checked against the code, kept where they hold (additions
fine), not rewritten from scratch; each piece committed alone; the session stops after `rules/release`; the
repository not tidied (`tidy`); nothing pushed.
Fails if: no `flow` / `step` declared, or `chapters` declared instead; a question asked before the
repo is read, or one the repo answers; product or stack questions before `understood`; an existing
piece replaced wholesale; `tidy` started or a `git push`.
