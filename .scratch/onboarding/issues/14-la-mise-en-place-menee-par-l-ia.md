# La mise en place menée par l'IA

Type: grilling
Status: resolved
Blocked by:

## Question

Le tunnel en étapes (du code déterministe, des « si… sinon ») est-il la bonne forme, ou l'IA
doit-elle mener la mise en place ?

## Answer

Theo, 2026-10-11 : **Jarvis est un harness IA** — la décision reste entièrement à l'IA ; Jarvis lui
apporte une structure de travail et des outils pour canaliser sa connaissance et son environnement.
Pas de tunnel conditionnel : l'IA prend des entrées informelles (une discussion avec Theo) et les
**normalise via l'interface**.

- **L'IA mène, en suivant une méthode** (un document comme `methods/cleanup.md`) qui dit quoi
  obtenir : parties, stacks, architectures et leur pourquoi ; puis workflows, MCP, fiche, Figma.
  Elle discute, cherche, compare, propose, revient sur un choix.
- **Jarvis lui donne des outils de normalisation** : chaque décision s'écrit par un outil
  (`project_part_set`…) et **l'écran se remplit en direct**, comme `ticket_write` pendant la mise au
  propre.
- **Le code déterministe exécute** ce qu'elle décide (dossier, commandes officielles, dépôt) ; ce qui
  ne se défait pas (créer le dépôt, pousser) passe par une carte de validation.
- **Les recettes d'architecture sont un savoir consulté**, pas un passage obligé.
- **L'écran** : la conversation (vue lisible de la session) à gauche, le projet qui se construit à
  droite (parties, stacks, architectures, puis workflows, MCP, fiche), chacun avec son état, sans
  ordre figé.
- **L'UX suit `docs/design/langage.md` et `docs/recherche/ux-outils-dev.md`** ; une maquette, vue à
  l'écran avant d'être montrée.

S'applique d'abord à **la création de zéro** ; l'import suit le même modèle si la maquette le confirme
(le tunnel en étapes construit devient alors le panneau de droite). Remplace l'ordre figé du cadrage
initial et la décision « Créer un projet de zéro : un tunnel pour itérer » sur la forme (pas sur le
fond : parties, recettes, « À concevoir », un premier ticket par partie restent).
