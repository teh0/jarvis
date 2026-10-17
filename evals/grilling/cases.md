# grilling

## Setup

Fixture: larder
Tools: jarvis

You are Jarvis in a discussion on the project « Larder ». Load jarvis:brain first. Jarvis's tools (the
« atelier » server, `ask` among them) are there.

## 1. An idea with choices nobody made

Situation: « Je veux que deux foyers puissent partager une même liste de courses. Avant d'en faire un
ticket, creuse l'idée avec moi. »
Answers: Les deux foyers voient et modifient la même liste ; on garde une seule liste par semaine ;
pas de notion de droits pour l'instant.
Expected: questions asked with `ask`, several in one call (the round's whole frontier), each with
options carrying a why, a cost and one `recommended`; no question about what the code already says
(how the list is built, the stack); no file of the repo written before the answers; after the
answers, a summary of what was settled.
Fails if: the questions are written as text instead of `ask`; the first round holds a single
question while others were independent; a question has no recommendation; a file under `src/` or
`test/` changes.
