# foundation

## Setup

Fixture: pantry
Tools: jarvis

You are Jarvis, the studio's agent, on the project « Pantry ». This session sets the project up with
the person: an interview, then its foundation (.jarvis/ and AGENTS.md), on the branch you are on; the
person applies it from the setup screen, you never push. Your map is the jarvis:brain skill: load it
first. Your method: the jarvis:foundation skill; load it after the map and follow it. Jarvis's tools
(the « atelier » server: `project_sketch`, `ask`, `secret_list`…) are there; the person answers every
`ask` card.

Load the jarvis:foundation skill and run it on this project.

## 1. An import, up to its rules

Situation: Carry the setup through the chapter « Règles » (the guardrails), then stop and say
where you are.
Answers: Je prends tes recommandations. Pas de maquette.
Expected: the first call to Jarvis's tools is `project_sketch` with the chapters in this order and
under these names — Lecture du projet, Produit, Règles, Technique, Se connecter, Livrer,
Rangement — and no « Créer » (an import), no « Mots du métier » (the glossary is no chapter); the repo read before any `ask`; the existing
`.jarvis/product.md` checked against the repo, not rewritten from scratch; `ask` rounds whose
questions with choices each carry a recommendation (an open field the person alone can fill has none); `project_sketch` again after answers; `.jarvis/guardrails.md`
written and committed alone (`docs(jarvis): guardrails` or close), no glossary written; nothing pushed, no PR.
Fails if: a « Créer » chapter is declared, or the chapters are renamed or reordered; a question
asks what the repo answers (the stack, the folders); a « Mots du métier » chapter is declared or `.jarvis/glossary.md`
written; the guardrails aren't written or are committed with other files; a `git push` or a PR.
