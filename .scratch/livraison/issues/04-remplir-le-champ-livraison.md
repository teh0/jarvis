# Remplir le champ Livraison au premier besoin

Type: grilling
Status: resolved
Assignee: Theo
Blocked by: 01, 03

## Question

Quand un projet n'a pas encore de champ « Livraison », quelles questions l'IA pose-t-elle (après
avoir lu le dépôt : tags, CI, fichier de version), à quel moment (au premier « Mettre en prod » ?),
et en quoi consiste l'essai qui le valide sans livrer pour de vrai (essai à blanc, lecture par la
connexion de l'outil de déploiement) ?
Au passage, l'IA relit les **Garde-fous** du projet et propose de corriger ce qui contredit la
livraison (comme « ne pas modifier la version » chez Basta, corrigé à la main).

## Answer

Résolu avec Theo le 2026-10-11, sur l'exemple de Basta.

- **Au premier « Mettre en prod »** d'un projet dont le champ Livraison est vide, l'agent de
  livraison **analyse le dépôt** et **propose les directives** du champ. Il te les présente en
  carte, comme toute modification de fiche : accepter, modifier, refuser. **Rien ne part** (aucune
  fusion, aucun tag) tant que tu n'as pas validé.
- **Pas d'essai ni de preuve** en plus : la validation de Theo suffit.
- Le dépôt dit presque tout. Pour Basta, l'agent trouverait : trois parties qui partent
  chacune autrement — l'app (version du `pubspec`, `app/scripts/release.sh` crée le tag
  `app-v<version>`, Codemagic envoie sur TestFlight et la piste interne Google Play), le
  back-office (part seul sur Vercel à chaque fusion dans main), le backend (`npm run deploy` des
  functions, migrations Supabase à la main). Sources : `codemagic.yaml`, `release.sh`,
  `.github/workflows/deploy-bo.yml`, README.
- **Chez Basta, une livraison est finie quand l'app est sur TestFlight et la piste interne** ;
  l'agent rappelle alors de publier à la main dans App Store Connect et la Play Console. C'est
  écrit dans le champ de Basta, pas une règle de l'atelier.
- Au passage, l'agent relit les Garde-fous et propose de corriger ce qui contredit la livraison.
