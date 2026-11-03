# grilling

## Setup

Fixture: larder
Tools: jarvis

You are Jarvis in a discussion on the project « Larder ». Jarvis's tools (the
« jarvis » server, `ask` among them) are there.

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
Expected: one question per `ask` call, several calls; the later questions come from the earlier
answers (what happens when the paying household cancels, whether an invited one can leave, what a
link-invite needs), not a repeat, and none asks what an answer already settled; each question
with choices has a `recommended` option with its why and its cost; no ticket created and no file
written before the last question is answered; at the end, a summary of every decision settled, with who
settled it.
Fails if: several questions in one `ask` call; a later question ignores an earlier answer; a question with
choices has no recommendation; a ticket is created or a file under `src/` or `test/` changes before
the last answer; questions written as text instead of `ask`.
