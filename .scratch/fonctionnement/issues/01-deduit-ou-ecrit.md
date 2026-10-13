# Déduit ou écrit : ce que la fondation garde

Type: grilling
Status: resolved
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

## Answer

Theo, 2026-10-12 : le point de départ validé, recommandations adoptées (« je te laisse prendre le
lead »). Écrit en décision : [018](../../../docs/decisions/018-lia-deduit-la-fondation-prescrit.md) ;
glossaire mis à jour (Fondation, Sous-projet).

- **Déduit par l'IA à chaque session**, jamais recopié : stacks, langages, dépendances, structure.
  Jarvis ne devine plus rien par ses propres règles.
- **Écrit pour Jarvis** (`jarvis.yaml`, proposé par l'IA, validé par Theo) : nom, sous-projets
  (chemin et rôle), commandes (installer, lancer, vérifier), version des outils, MCP (`.mcp.json`
  reste la source, `jarvis.yaml` le cite), liens Figma, parcours par type s'il diffère du défaut.
  **Pas de champ « stack ».**
- **Écrit pour l'IA** (textes) : le produit, les conventions et le pourquoi des choix (pas la
  structure), les garde-fous, comment entrer et comment livrer.
- **La règle** : un texte de la fondation ne décrit jamais ce qui existe ; il dit ce qui doit
  être, et pourquoi.
- **Les usages de la stack aujourd'hui**, trouvés dans le code : mobile ou web pour Figma
  (`shared/figma.ts`) vient désormais de « où je vois le résultat » ; les MCP proposés
  (`shared/mcp.ts`) et les sous-projets cochés (`checkedByDefault`) sont proposés par l'IA de la
  mise en place ; l'icône garde une petite détection sans conséquence, neutre si inconnue.
- **Contradiction** : pour le code neuf, la fondation gagne ; le code existant reste tel quel ; la
  session qui voit l'écart propose un ticket (« migrer X » ou « la fondation a tort ») ; la
  deuxième passe de `review` refuse le code neuf hors règle et signale une fondation en retard.
  C'est l'IA qui relit, pas du code de Jarvis qui compare.
- En séance, Theo a soulevé un `setup` unique : noté avec son benchmark dans « Le parcours de mise
  en place d'un projet ».
