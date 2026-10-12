# Le glossaire d'un projet

Type: grilling
Status: resolved
Blocked by: 03

## Question

Theo, 2026-10-12 : chaque projet a son langage commun (comme le `GLOSSARY.md` de Jarvis), et
Jarvis le montre dans les réglages du projet. Chez Matt, un `GLOSSARY.md` à la racine du dépôt,
tenu à jour par `domain-modeling` pendant les discussions, lu par ses autres skills (tickets écrits
avec ses mots, relecture qui signale un nom trompeur) ; Basta en a déjà un sous l'ancien nom
(`CONTEXT.md`). À trancher : où il vit (racine, comme Matt, ou dans `.jarvis/`) et dans quelle
langue (celle du projet, alors que la fondation est en anglais) ; quels skills le lisent et ce
qu'ils en font (`cleanup`, `plan`, `review`) ; qui l'écrit et comment un ticket l'enrichit (une
proposition qui passe par la PR, comme une leçon) ; ce que les réglages du projet en montrent, et
si Theo peut l'y modifier ; comment l'import le trouve ou l'amorce (un `CONTEXT.md` existant).

Fait à garder en tête (« Les recettes d'architecture », 2026-10-12) : le langage omniprésent est le
premier principe des packs. Recommandation : le glossaire devient une huitième pièce de la
fondation, écrite par la mise en place (sur Basta, le CONTEXT.md existant en serait la base).

## Answer

Theo, 2026-10-12 : « une idée fondamentale », et le développement repose sur le DDD (décision [020](../../../docs/decisions/020-le-developpement-sur-le-ddd.md)). Le glossaire est une pièce obligatoire de la fondation, `.jarvis/glossary.md` : les domaines (ce que chacun couvre, où il vit) et le langage omniprésent de chacun (le mot, son sens, ceux à éviter). La mise en place l'écrit depuis l'existant (CONTEXT.md…) ; plan, review et foundation-update s'en servent ; l'answerer le lit.
