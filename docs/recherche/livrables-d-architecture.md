# Benchmark : les livrables d'architecture (plan des écrans, parcours, wireframes)

Fait le 2026-11-16 pour écrire `design-sitemap`, `design-flows` et `design-wireframes` à partir de
`skills/design/structure.md` et du kit de structure de `skills/design/templates/README.md` (tous deux retirés).

## Ce que font les pros

Veille du 2026-11-16, reprise dans les gabarits.

- **Plan des écrans** : un arbre de haut en bas ou de gauche à droite, niveaux alignés, liens orthogonaux depuis un
  bus commun, la navigation globale montrée une fois, les pages utilitaires à part, une légende quand des liens en
  pointillés apparaissent (études de cas d'Eleken ; vocabulaire visuel de Garrett). Repris : l'arbre par profondeur,
  une voie par onglet, les liens « seulement si » en pointillés, les liens orthogonaux. eleken.co/blog-posts/sitemap-ux
- **Parcours** : pilule pour le début et la fin, rectangle pour un écran ou une action, losange pour une décision aux
  sorties « oui / non » nommées, de gauche à droite, une seule notation partout ; la fidélité à la mesure de l'étape
  (guide user flow de Figma, Overflow). Repris : tout, plus les états et les étapes système en formes à part.
  figma.com/resource-library/user-flow · overflow.io/blog/design-fidelity-in-user-flow-diagrams
- **Wireframes et wireflows** : une flèche depuis l'élément touché vers l'écran qu'il ouvre (NN/g) ; des notes
  numérotées sur l'élément, leur texte à côté ou dessous, dans une couleur que les écrans n'ont pas, courtes
  (Balsamiq). Repris : l'élément touché cerclé, les notes hors de l'écran, un seul accent.
  nngroup.com/articles/wireflows · balsamiq.com/learn/ui-control-guidelines/annotations

## Les skills lus en entier

| Source | Repris | Laissé, et pourquoi |
|---|---|---|
| `skills/design/structure.md` (Jarvis) | la structure avant tout style ; la méthode est celle de `ux` ; la validation par une carte, redessinée et remontrée | la carte de structure en HTML (nœuds en mini-wireframes, liens SVG) : remplacée par le `.mmd` que Jarvis dessine |
| Kit de structure, `skills/design/templates/README.md` (Jarvis) | une seule numérotation ; le contrat Mermaid (classes, liens, bloc `%%`) ; une voie par onglet ; un parcours par fichier, chemin heureux d'abord ; wireframes en gris, à la taille de l'appareil, planche en iframes | « ouvrir dans la vue parcours » : un agent ne le peut pas, le script de la toile lit le fichier avec le parseur de Mermaid à la place |
| `figma-generate-diagram`, `references/flowchart.md` (Figma) | une direction choisie une fois (`LR`) ; le losange pour les décisions, la pilule pour début et fin ; « la forme porte le sens », pas répété dans le texte ; libellés de liens courts, des verbes ; l'ordre du fichier guide ELK | les couleurs et `style` par sous-groupe (chez nous, le thème est celui de Jarvis) ; la palette de formes FigJam (cylindres, hexagones…) : nos cinq classes suffisent |
| `ux` (Jarvis) | appelé tel quel : classer, couper, sections en noms, le rôle de chaque écran, tous les états | rien recopié (une règle, un endroit) |

## Ce que la baseline a montré (sans les skills, Sonnet, 2026-11-16)

- Plan : écrit en Markdown (`.jarvis/information-architecture.md`), ou « le plan n'existe que dans la carte de
  validation » ; un écran inséré renumérote la suite (« L'acompte passe en 1.5 ») sans toucher aux wireframes.
- Parcours : en-têtes sans `task` / `who` / `success` ; sans plan, aucun signalement, un plan de code à la place ;
  un écran neuf « 2.2 » inventé dans le parcours.
- Wireframes : « les chiffres de la maquette sont inventés » (acompte de 10 €, annulation à 48 h) ; pas de planche ;
  fichiers nommés `planning.html` ; une fois des wireframes ASCII dans `.jarvis/wireframes.md`.
- Partout : rien commité (« Dis-moi si tu veux un commit »).
