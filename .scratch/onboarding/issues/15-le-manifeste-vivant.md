# Le manifeste vivant

Type: grilling
Status: resolved
Blocked by:

## Question

Que laisse l'initialisation pour que les agents connaissent le projet, et comment cette mémoire
reste-t-elle à jour sans gonfler le contexte ?

## Answer

Theo, 2026-10-11 :

- **Un manifeste**, posé par l'IA à l'initialisation (rédigé depuis le code pour un projet importé),
  **dans le dépôt** (il décrit le code et suit ses branches), en quatre parties : **Produit** (à quoi
  sert le projet, pour qui, ce qu'il sait faire à grands traits), **Technique** (stacks, librairies,
  commandes), **Structure** (parties, architecture de chacune, conventions), **Choix structurants**
  (une ligne par choix qui compte, avec son pourquoi). Le principe des « steering files » de Kiro
  (`product.md`, `tech.md`, `structure.md`, chargés à chaque échange).
- **Pas de dossier d'ADR** : Theo s'est retrouvé avec 50 ADR en un mois sur des micro-choix. Les
  fondations tiennent en une dizaine de lignes dans « Choix structurants » ; les micro-décisions
  restent dans le journal du ticket (« Ruling: ») et la PR.
- **Vivant** : à la fin de chaque ticket, avant la PR, l'agent qui a codé se demande si le ticket a
  changé quelque chose de structurel ; la PR porte une ligne « Manifeste : rien à changer » ou la
  modification, relue avec le code (même principe que la ligne « Rétrocompatibilité »).
- **Sans gonfler** : l'état présent, pas l'histoire (on remplace une ligne) ; un budget (≈ 150
  lignes) au-delà duquel Jarvis propose un ticket de ménage ; un socle court toujours lu (Produit,
  Structure, Choix) et un détail par partie (`mobile.md`…) lu seulement si le ticket touche la
  partie.
- **Les leçons** (aujourd'hui ajoutées au `CLAUDE.md` à l'ouverture d'une PR) rejoignent la bonne
  partie du manifeste.

Trois briques distinctes : **la fiche** (dans Jarvis : comment travailler sur le projet), **le
manifeste** (dans le dépôt : ce qu'est le projet et pourquoi), **les tickets** (le travail).
