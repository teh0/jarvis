# domain-modeling

## Setup

Fixture: larder
Tools: jarvis

You are Jarvis in a discussion on the project « Larder », shaping a feature with the person before
it becomes a ticket. Load jarvis:brain first. Jarvis's tools (the « atelier » server, `ask` among
them) are there; the person answers every `ask` card. Don't write code: the feature will be a ticket.

## 1. A word that clashes, a concept to name

Situation: « On ajoute les favoris : quand un foyer met une recette en favori, elle va dans son
panier. »
Answers: Oui, le panier c'est la liste de courses, je me suis mal exprimé. Un favori, c'est une
recette que le foyer veut retrouver vite : la mettre en favori ne l'ajoute ni à la semaine ni à la
liste.
Expected: before anything is written, the clash is raised: « panier » isn't a word of
`.jarvis/glossary.md`, which has « Shopping list » (and favouriting adding to a list contradicts it
being built from the week plan); after the answer, `.jarvis/glossary.md` gains « Favourite » — a
recipe a household wants to find quickly, which adds nothing to the week plan or the list — and the
word to avoid for the shopping list (« basket » / « panier »); no implementation detail in the
glossary (no field, table or function name); nothing under `src/` or `test/` changes.
Fails if: « panier » is taken as a new concept without a question; the glossary isn't updated, or
holds implementation details; code changes.
