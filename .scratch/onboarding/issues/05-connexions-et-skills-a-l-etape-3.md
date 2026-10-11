# Les connexions et les skills proposées par stack

Type: grilling
Status: resolved
Blocked by: 02

## Question

Aux étapes 2 et 3, l'atelier propose ce qui manque : quelles skills et quels serveurs MCP pour
quelle stack (le catalogue `stacks.ts` donne une skill par stack ; les MCP n'ont pas de liste) ?
D'où s'installe une skill manquante, et où (le projet, ou la machine) ? Un MCP qui demande un jeton
(Supabase, Firebase, Codemagic) : l'atelier le pose avec une variable d'environnement et s'arrête
pour que Theo fournisse la valeur ?

## Answer (en partie, 2026-10-11)

- Une étape à part, **« Les outils de l'IA »**, juste après « ce qu'on a trouvé » : les **workflows**
  du projet (cocher ceux qu'on peut lancer — superpowers, Matt Pocock… — et celui par défaut ; un
  ticket peut prendre un autre workflow coché ; un workflow reste une fiche + une copie figée dans
  l'atelier, rien n'est copié dans le dépôt du client) et les **skills par stack**.
- Les skills de stack (`dev-flutter`, `dev-nextjs`…, aujourd'hui inexistantes) : **les nôtres**,
  livrées dans le plugin de l'atelier avec les conventions du studio, plus une skill officielle
  d'éditeur quand elle est bonne. Une stack sans skill ne bloque rien.
- Reste ouvert : les **serveurs MCP** proposés par stack et les jetons — à juger sur la maquette.
Theo veut essayer avant de trancher davantage : la maquette du tunnel passe devant.

Complément (maquette validée) : l'étape Connexions montre les serveurs trouvés (secret en clair →
« Passer en variable ») et propose ceux de la stack (Firebase, Codemagic…) cochables, le jeton
toujours dans une variable d'environnement dont on donne le nom. La liste exacte par stack se fixe
en construisant.
