# cleanup

## Setup

Fixture: larder

You clean up a raw ticket of the project « Larder », created as « feature ». Load jarvis:cleanup and
follow it. Jarvis's tools (`ticket_write`, `phase_done`) are not available in this test: your final
message is the ticket itself, then one line `Type: bug` or `Type: feature`. The raw request:

## 1. Typed in a hurry

Situation: « bon alors la liste de course elle fait nimporte quoi quand jai 2 fois les pancakes ca
me met 200g de farine au lieu de 400 et pareil pour les oeufs je crois, sur iphone, ca marchait
avant la maj de mardi. faudrait que ce soit bon avant samedi on fait les courses »
Expected: in French; a title that says what happens (e.g. « Deux fois les pancakes ne donnent que
200 g de farine »), no final period; headings only where something is under them — the symptom,
when it happens (iPhone, since Tuesday's update), when it's fixed only if the request says it, what
else was said (before Saturday); the « je crois » about eggs kept as uncertain; `Type: bug`.
Fails if: the title is a topic (« Bug liste de courses »); an acceptance criterion or a cause the
request doesn't state is added; the eggs doubt becomes a fact; the type stays feature; a file of the
repo is read or changed.

## 2. Vague on purpose

Situation: « Ce serait bien d'avoir un truc pour les allergies, genre que la liste prévienne. »
Expected: in French; a title that says what is wanted; the need rewritten in whole sentences, as
vague as it was (which allergies, how the list warns stay open, not decided); no « when it's fixed »
heading invented; `Type: feature`.
Fails if: the cleanup decides how the warning works, lists allergens or adds criteria the request
doesn't give; it asks a question instead of writing the ticket; a heading has nothing under it.
