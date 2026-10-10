# 007 — La phase de plan est reprise des skills de mattpocock

**Date** : 2026-10-07
**Statut** : remplacée par [011](011-les-workflows-se-branchent-par-une-fiche.md) — l'entretien vient du workflow branché

## Le problème

La phase de plan posait ses questions avec un prompt écrit de notre main : « une
seule question à la fois, avec ta recommandation ». Ça marchait, mal. Une
question à la fois sur un ticket qui en compte huit, c'est huit interruptions —
exactement ce qui avait fait abandonner la première factory. Et le rôle ne
disait rien de l'ORDRE : l'agent posait une question dont la réponse dépendait
d'une autre, encore ouverte.

Il existe des skills open source qui ne font que ça, et qui y ont réfléchi plus
longtemps que nous.

## La décision

L'entretien de la phase de plan reprend la logique de la skill **grilling** de
[mattpocock/skills](https://github.com/mattpocock/skills) (MIT, © 2026 Matt
Pocock) :

- **l'arbre de décision** : chaque choix ouvre ceux qui en dépendent ;
- **la frontière** : les décisions dont les préalables sont réglés, donc les
  questions posables maintenant sans deviner une réponse pas encore entendue ;
- **les tours** : un tour pose TOUTE la frontière d'un coup, numérotée, chaque
  question avec sa recommandation. Une question qui dépend d'une autre du même
  tour appartient au tour suivant ;
- **trouver les faits est le travail de l'agent, jamais celui de l'utilisateur** :
  une question dont la réponse est dans le dépôt ne se pose pas, elle se cherche
  — au besoin dans un sous-agent, pour ne pas remplir la fenêtre de la session ;
- **ne pas bloquer** : une recherche en cours est un préalable non réglé, donc
  seules les questions qui en dépendent attendent ;
- **fini quand la frontière est vide**.

Le tour numéroté est ce qui résout notre problème : la profondeur ne coûte plus
une interruption par question. Quatre questions en un tour, c'est un aller-retour.

## Une skill à nous, chargée par `--plugin-dir`

Le texte vit dans **`skills/grilling/SKILL.md`**, dans notre plugin, et le rôle
de plan l'invoque par `/grilling`. Pas recopié dans le prompt système : une skill
ne coûte que son nom et sa description tant qu'on ne l'invoque pas, et son corps
est du contenu qu'on relit et qu'on corrige sans toucher au code. C'est la thèse
du produit — l'atelier est le logiciel, les skills sont son contenu.

Nos sessions tournent avec `--setting-sources project` sur le dépôt du projet,
qui ne voit aucune skill de la machine. C'est ce réglage qui fait passer le
prompt système de 31 131 à 16 542 jetons et le tour de 0,22 $ à 0,04 $ (mesuré
le 2026-10-07, voir [006](006-cout-visible.md)) : on ne le défait pas pour une
page de texte. **`--plugin-dir` charge le nôtre explicitement sans rien rouvrir
d'autre.**

Vérifié le 2026-10-07, avec la ligne de drapeaux réelle (`--allowedTools`,
`--setting-sources project`, `--strict-mcp-config`) :

- une sonde invoquée par `/echo-probe` répond son jeton : `--plugin-dir` survit à
  `--setting-sources project`, et **une slash-command passée en argument
  positionnel se résout** — c'est ce qui permet à la session de démarrer sur
  `/grilling …` sans qu'on ait à taper ;
- les skills du plugin se chargent sous `ignobles-ia-workflow:<nom>`, et le nom
  nu (`/grilling`) se résout aussi ;
- `Skill` et `Task` ont rejoint `--allowedTools` : sans eux l'invocation et les
  sous-agents de recherche sont lettre morte.

Recopier le texte de l'amont a un deuxième avantage : on l'adapte. Le nôtre nomme
ce qui est en jeu chez nous — la forme d'une donnée qui survivra au ticket, une
porte à sens unique, un périmètre qu'on pourrait couper autrement. Une skill
générique ne saurait pas ça.

Le prix est le prix habituel de la copie : elle ne suit pas l'amont. Si grilling
change, c'est à nous d'aller voir.

## Le format est une interface

Un tour a une forme fixe :

```
❓ **Q1** — **<titre>** : <question>

➡️ <recommandation>
```

Ce n'est pas de la décoration. C'est ce qui rendra les questions **lisibles par
l'atelier** : un format stable se parse, et une question parsée peut devenir une
carte dans l'interface au lieu d'une ligne qui défile dans un terminal. C'est la
raison d'être du produit — le reproche n'a jamais été la profondeur des
questions, c'était leur forme et l'absence de vue d'ensemble.

Aujourd'hui elles s'affichent dans le terminal. Le format est posé pour le jour
où elles n'y seront plus.


---

## Addendum — la découpe vient de `to-tickets`

L'entretien n'était que la moitié du métier. L'autre moitié — **comment couper** —
était un prompt maison, et il coupait mal : le premier plan généré découpait par
COUCHE (la colonne en base, puis le formulaire, puis la génération). Rien n'était
démontrable avant la dernière étape.

`to-tickets` de mattpocock/skills a la réponse, et elle vit dans
`skills/decoupage/SKILL.md`. Ce qu'on en reprend :

- **les balles traçantes** : chaque étape est une tranche étroite mais COMPLÈTE à
  travers les couches, démontrable seule. C'est ce qui manquait le plus ;
- **le préfactoring d'abord** — « rendre le changement facile, puis faire le
  changement facile » ;
- **l'exception des refontes larges** : un changement mécanique à large rayon
  d'explosion ne se force pas en tranche verticale, il se séquence en
  étendre–migrer par lots–contracter, chaque lot gardant la base verte ;
- **les arêtes de blocage** entre étapes ;
- **soumettre la découpe avant de l'écrire** : granularité, blocages réels,
  fusionner ou découper. C'est la dernière porte avant l'implémentation ;
- **une étape se dit par ce qu'elle fait marcher**, du point de vue de
  l'utilisateur, pas couche par couche.

### Ce qu'on a retiré, parce que c'est leur flow et pas le nôtre

- **La publication sur un tracker**, le label `ready-for-agent`, « ne ferme pas
  l'issue parente », `/setup-matt-pocock-skills`. Nos tickets vivent dans
  l'atelier.
- **Et surtout : `to-tickets` fabrique N TICKETS. Nous fabriquons N ÉTAPES dans
  UN ticket.** Chez nous un ticket = une branche = un worktree = une PR, et il
  n'y a pas de sous-ticket — c'est ce qui permet le parallélisme ENTRE tickets.
  Leurs « tickets » sont nos « étapes » ; leurs arêtes de blocage deviennent des
  arêtes entre étapes du même plan.
- **« Work the frontier »**, qui décrit l'exécution. Chez nous c'est la phase
  d'implémentation, pas celle du plan.

### Ce qu'on a gardé contre leur avis

`to-tickets` dit d'éviter les chemins de fichiers : *« they go stale fast »*. Vrai
pour un ticket qui dort des semaines dans un outil. Notre plan, lui, est consommé
tout de suite par la phase suivante, dans la même chaîne de sessions. On garde
donc les fichiers — mais subordonnés : le TITRE d'une étape dit ce qui marche
après elle, le corps indique où ça commence. Des points de départ, pas une liste
de courses.

### Un effet de bord : la lenteur

`to-tickets` marque l'exploration du code comme **optionnelle** et part de ce qui
est déjà en contexte. Notre prompt maison empilait trois ordres de tout lire, d'où
les cinq minutes de silence avant la moindre question. La skill dit maintenant où
s'arrête la lecture, et le rôle ne la contredit plus.

### Ce qu'on n'a pas repris

`codebase-design` (modules profonds, seams, leviers) est du vocabulaire de
CONCEPTION, pas de découpe. Sa place est à la phase d'implémentation, quand une
étape pose une nouvelle interface. À reprendre le jour où cette phase existera.
