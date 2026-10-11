# La colonne « À livrer » et la sélection

Type: prototype
Status: resolved
Assignee: Theo
Blocked by: 03

## Question

À quoi ressemble la colonne « À livrer » : ce que dit chaque carte (PR ouverte, fusionnée, CI),
comment on coche plusieurs tickets et où vit le bouton « Mettre en prod », ce qui est cochable ou
non, et ce que montre la colonne pendant qu'une livraison est en cours ?

## Answer

Validé par Theo le 2026-10-11, sur une maquette dans la vraie page Tickets.
Maquette : branche `prototype/a-livrer` (`apps/atelier/src/renderer/src/PrototypeALivrer.tsx`).
Une seule version (pas trois), sur le langage de l'atelier (`docs/design/langage.md`).

- **« À livrer » est un groupe de plus** après « À vérifier », même en-tête que les autres ;
  en tableau, une cinquième colonne. Le groupe « Livrés » disparaît.
- **Une ligne = la ligne d'un ticket** (32 px) : icône de la PR (ouverte / fusionnée) à la place
  de l'état, identifiant, type, titre, puis la CI et le numéro de PR. La CI est un rappel gris ;
  seul l'échec est rouge, parce qu'il empêche de livrer.
- **Cocher, façon Linear** : la case remplace l'icône au survol, et partout dès qu'un ticket est
  coché. Une **barre d'action** apparaît en bas, sur la surface du dock : « 2 à livrer · basta »,
  « Tout décocher », « Mettre en prod ».
- **Ce qui ne se coche pas**, avec la raison en info-bulle : CI en échec ou en cours, ticket d'un
  autre projet (une livraison = un projet), projet qui livre déjà.
- **Une PR fusionnée à la main** est déjà dans main : cochée d'office, on ne la décoche pas.
- **Pendant une livraison**, un seul bloc en tête du groupe : « Livraison en cours · basta » (seul
  endroit en couleur), les tickets qui partent, puis « Étapes 2/4 » (fusionner les PR, numéroter
  la version, build, publier) en lignes d'étape grises ; dessous, « Pas dans cette livraison ».
  En tableau, une carte « Livraison en cours » porte l'étape, sa durée et les tickets qui partent.
- Tiré en route : **chaque projet a son icône** sur les cartes (déjà construit, commit « chaque
  projet a son icône »).
