# Le numéro de version d'une livraison

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

Chez Basta, une livraison de l'app monte la version du `pubspec` (`1.2.1+101`) ; le numéro de
build, lui, est calculé par Codemagic. Qui choisit le numéro (1.2.2 ou 1.3.0) : l'agent d'après
ce qui part (bugs seulement → 1.2.2, une feature → 1.3.0), toi à chaque fois, ou la règle écrite
dans le champ Livraison du projet ? Et dans un monorepo, quelles parties ont un numéro (l'app
oui ; le back-office et le backend ?) ?

## Answer

Résolu avec Theo le 2026-10-11, sur l'exemple de Basta.

- **Le numéro, c'est la version de l'app à monter pour TestFlight** (`app/pubspec.yaml`,
  `1.2.1` → `1.3.0`) : l'agent la commite dans main, puis le tag `app-v1.3.0` part. Le numéro de
  build (`+N`) n'est pas à choisir : Codemagic le calcule depuis TestFlight et Google Play.
- **L'atelier propose, sans IA** : au moins une feature → le chiffre du milieu (1.3.0) ; que des
  bugs → le dernier (1.2.2). Le numéro s'affiche sur le bouton de la barre, « Mettre en prod ·
  1.3.0 », avec un petit menu pour choisir un autre (1.2.2, 2.0.0). **Le clic vaut accord** :
  l'agent ne redemande pas.
- **C'est le champ Livraison qui dit si un projet a un numéro, et sa règle** ; il passe avant la
  règle par défaut. L'atelier n'a aucune règle par type de projet :
  - une app (Basta) : un numéro, monté à chaque livraison ;
  - un produit web déployé à chaque fusion (le back-office de Basta) : pas de numéro, le bouton
    dit « Mettre en prod », la livraison s'appelle par sa date ;
  - un projet web versionné (`package.json`, tags `v…`) : comme une app.
- Dans le monorepo de Basta, seule l'app a un numéro ; back-office et backend n'en ont pas.
