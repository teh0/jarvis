# Le numéro de version d'une livraison

Type: grilling
Status: open
Blocked by:

## Question

Chez Basta, une livraison de l'app monte la version du `pubspec` (`1.2.1+101`) ; le numéro de
build, lui, est calculé par Codemagic. Qui choisit le numéro (1.2.2 ou 1.3.0) : l'agent d'après
ce qui part (bugs seulement → 1.2.2, une feature → 1.3.0), toi à chaque fois, ou la règle écrite
dans le champ Livraison du projet ? Et dans un monorepo, quelles parties ont un numéro (l'app
oui ; le back-office et le backend ?) ?
