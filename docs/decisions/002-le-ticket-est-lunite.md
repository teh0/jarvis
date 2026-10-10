# 002 · Le ticket est l'unité, pas la session

**Adoptée.** Octobre 2026. Ses colonnes sont **renversées par [010](010-deux-etats-par-ticket.md)**.

## La décision
L'objet que l'interface manipule est le **ticket**. Une session d'agent n'est qu'un de ses
états, pas une entité qu'on liste.

Un ticket porte un **type de travail** — Feature, Bug, Refacto, Tâche — qui dit la nature de ce
qu'il demande. Ce n'est pas une hiérarchie : il n'y a ni epic ni sous-niveau.

Un ticket vise toujours **un projet et un périmètre**, parce que les dépôts sont des monorepos
et que le périmètre décide du skill de stack à charger.

## Pourquoi
Une première maquette listait les sessions en cours. Elle répondait à « qu'est-ce qui tourne »
mais pas à « où en est ce travail », qui est la vraie question. Une session qui meurt ne veut
pas dire qu'un ticket est fini.

## Conséquences
Le tableau est un **kanban** par état de la chaîne : À prendre · En cours · En revue · À
fusionner. Cliquer une carte ouvre un panneau latéral à la Notion : titre, propriétés, puis
contenu.

**« Te attend » n'est pas une colonne.** Une escalade est une *pause*, pas une étape : le ticket
reste là où il en était, et sa carte passe en ambre. L'agrégat des décisions vit dans son propre
écran.

Le type de travail et la voie choisie par le routeur peuvent diverger, et c'est sain : un Bug
peut passer par un cadrage complet si le corriger demande une décision produit.
