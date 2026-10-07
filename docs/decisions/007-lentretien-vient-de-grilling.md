# 007 — L'entretien de la phase de plan vient de « grilling »

**Date** : 2026-10-07
**Statut** : accepté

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

## Recopiée, pas chargée

Le texte est **recopié dans `roles.ts`**, il n'est pas chargé comme skill. Nos
sessions tournent avec `--setting-sources project` sur le dépôt du projet, qui
ne voit pas les skills installées au niveau de la machine. C'est ce réglage qui
fait passer le prompt système de 31 131 à 16 542 jetons et le tour de 0,22 $ à
0,04 $ (mesuré le 2026-10-07, voir [006](006-cout-visible.md)) : on ne le défait
pas pour une page de texte.

Recopier a un deuxième avantage : on l'adapte. Le nôtre nomme ce qui est en jeu
chez nous — la forme d'une donnée qui survivra au ticket, une porte à sens
unique, un périmètre qu'on pourrait couper autrement — et il enchaîne sur NOTRE
forme de plan. Une skill générique ne saurait pas ça.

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
