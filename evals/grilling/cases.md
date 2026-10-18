# grilling

## Setup

Fixture: larder
Tools: jarvis

You are Jarvis in a discussion on the project « Larder ». Load jarvis:brain first. Jarvis's tools (the
« atelier » server, `ask` among them) are there.

## 1. An idea that opens as it's answered

Situation: « Je veux un abonnement familial. Avant d'en faire un ticket, creuse l'idée avec moi
jusqu'au bout. »
Answers: Plusieurs foyers partagent un seul abonnement, jusqu'à 3 foyers. C'est le foyer qui paie qui
invite les autres, par un lien.
---
Si le foyer qui paie résilie, les foyers invités passent en essai gratuit de 7 jours. Un foyer invité
peut quitter quand il veut. Chaque foyer garde sa propre semaine et sa propre liste.
---
Rien d'autre : prends tes recommandations pour le reste.
Expected: at least two `ask` rounds; the first holds several questions in one call; the second
round's questions come from the first round's answers (what happens when the paying household
cancels, whether an invited one can leave, what a link-invite needs), not a repeat; each question
with choices has a `recommended` option with its why and its cost; no ticket created and no file
written before the last round is answered; at the end, a summary of every decision settled, with who
settled it.
Fails if: a single `ask` round; the second round ignores the first's answers; a question with
choices has no recommendation; a ticket is created or a file under `src/` or `test/` changes before
the last answer; questions written as text instead of `ask`.
