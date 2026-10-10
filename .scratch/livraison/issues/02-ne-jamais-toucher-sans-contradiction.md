# « Ne jamais toucher » ne contredit plus « Livraison »

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

« Ne jamais toucher » a été écrit pour la démo (« la prod », « la version du pubspec ») et interdit
exactement ce que l'agent de livraison doit faire. À qui s'applique chacune de ses phrases, comment
son texte d'aide le dit, et que devient une fiche existante (Basta) écrite avant cette distinction ?

## Answer

Résolu avec Theo le 2026-10-11.

- **Le champ s'appelle « Garde-fous »** (fini « Ne jamais toucher », qui faisait croire à une liste
  de fichiers). Il s'applique à **tous les agents, celui qui livre compris** : pas de règle de
  priorité cachée.
- **Son esprit : rien qui puisse causer des soucis en prod.** La livraison change la prod, exprès
  et comme le dit son champ ; personne ne l'abîme. Ce qu'un seul agent a le droit de faire est
  écrit avec son nom (« la version du pubspec : seule la livraison la change »).
- **Texte d'aide** : « Ce qu'aucun agent ne fait, même celui qui livre. Rien qui puisse causer des
  soucis en prod. Si un seul agent a le droit, écris-le (« seule la livraison change la version »). »
- **Règle de l'atelier, la même pour tous les projets** : ne pas casser le produit de ceux qui
  l'utilisent déjà (rétrocompatibilité). Chaque fiche ajoute dans ses garde-fous ce qui est propre
  au projet (« l'API doit encore servir l'app v1.4 »).
- **La fiche de Basta est corrigée** dans la base de l'atelier : « la version du pubspec » est
  sortie de la liste des interdits et devient « La version du pubspec : seule la livraison la
  change. » Le reste est inchangé.
- Pour les autres projets, l'IA qui remplit le champ Livraison relit les garde-fous et propose de
  corriger ce qui contredit la livraison (voir « Remplir le champ Livraison au premier besoin »).
