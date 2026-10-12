# Déduit ou écrit : ce que la fondation garde

Type: grilling
Status: open
Assignee: Theo
Blocked by:

## Question

Brique par brique (le projet, les sous-projets et leurs stacks, les langages, les dépendances, les
commandes, les MCP, le workflow, Figma, le produit, l'architecture, les choix, les garde-fous, la
fiche), qu'est-ce que Jarvis **déduit du code à chaque fois** (la détection, relue, jamais recopiée)
et qu'est-ce que la fondation **écrit** parce que le code ne le dit pas ? Et quand les deux se
contredisent (la fondation dit Riverpod, le code est en Bloc), qui gagne et qui le signale ?

Point de départ (Theo, 2026-10-12, à valider en séance) : « déduit » ne veut pas dire « déduit par le
code de Jarvis ». Le catalogue de stacks codé (`src/shared/stacks.ts`, 7 justes sur 19 sur nos vrais
dépôts) ne se généralise pas à Swift, Go, Rust… Donc :
- **déduit par l'IA**, qui lit le dépôt à chaque session et connaît tous les écosystèmes : la stack,
  les librairies, la structure ;
- **écrit pour Jarvis** dans `jarvis.yaml`, proposé par l'IA et validé par Theo : ce que Jarvis
  exécute, en commandes (lancer, vérifier) — génériques pour tout langage ; la stack ne sert plus
  qu'à une icône, neutre si inconnue ;
- **écrit pour l'IA** dans les textes : le produit, le pourquoi des choix, les garde-fous ;
- le filet de la PR (fondation en retard sur le code) est tenu par l'IA qui relit, pas par du code.
