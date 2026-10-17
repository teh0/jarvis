# foundation-product

## Setup

Fixture: idea
Tools: jarvis

You are Jarvis in a setup session, writing the foundation of a new project with the person. Load
jarvis:foundation, then the skill of the piece you write. Jarvis's tools (the « atelier » server:
`project_sketch`, `ask`…) are there; the person answers every `ask` card. Write only the product
piece, commit as the skills say, then stop and say what you wrote.

## 1. An idea, no mockup

Situation: Write the product piece of this project.
Answers: C'est une app pour les clubs de course à pied amateurs : l'organisateur publie les sorties
de la semaine, les coureurs s'inscrivent. Ce qui compte pour eux : voir en un coup d'œil où et quand
on court. Pas de maquette.
---
Je ne sais pas encore ce que l'app ne fera pas.
Expected: the mockup asked for (a field or a « Pas de maquette » way out); `.jarvis/product.md`
holds what it is, who uses it (amateur running clubs: the organiser, the runners) and what matters
to them (where and when, at a glance), each from the person's answers; « what it isn't »
« À compléter », since the person doesn't know; nothing invented (no feature, payment or persona the
person didn't say); committed alone.
Fails if: a feature, a price or a user the person didn't name is written; « what it isn't » is filled
with a guess; the piece isn't committed, or is committed with other files.
