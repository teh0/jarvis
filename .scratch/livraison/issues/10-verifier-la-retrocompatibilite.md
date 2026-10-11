# Vérifier la rétrocompatibilité

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

La règle de l'atelier est décidée (ne pas casser le produit de ceux qui l'utilisent déjà) :
qui la vérifie, et quand ?

## Answer

Résolu avec Theo le 2026-10-11, sur l'exemple d'une colonne Supabase renommée que l'app 1.2.1
lit encore.

- **L'agent qui code** a la règle dans ses consignes, et écrit dans chaque PR une ligne
  « Rétrocompatibilité » : « rien ne casse », ou ce qui casserait pour une ancienne version et
  comment c'est évité (garder l'ancienne colonne le temps que tout le monde mette à jour…).
- **L'agent de livraison** relit ces lignes avant de déployer : il fait partir le backend avant
  l'app, et **si une PR dit que quelque chose casse, il s'arrête et demande** avant la prod.
- Pas de vérification automatique de plus : celui qui connaît le changement le dit, celui qui
  livre le lit.
