# Ce qui part sans ticket

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

Les commits poussés directement sur la branche principale et les PR faites hors de l'atelier
(sans ticket) partent avec la prochaine livraison, puisqu'ils sont dans main : la livraison
les montre-t-elle ?

## Answer

Résolu avec Theo le 2026-10-11.

- **Oui** : sous les tickets d'une livraison, une ligne « Hors ticket » liste ce qui part sans
  ticket — commits (hash, message) et PR (numéro, titre). Une livraison ne cache rien de ce qui
  part en prod.
- **Sans IA** : ce qui part depuis la dernière livraison (le dernier tag, ou la dernière
  livraison faite), moins ce qui vient des PR des tickets.
