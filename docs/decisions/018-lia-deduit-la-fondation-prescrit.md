# 018 · L'IA déduit, la fondation prescrit

**Adoptée.** 2026-10-12. Précise [014](014-des-champs-fixes-seulement-pour-lapp.md) pour la
fondation ; met fin au catalogue de stacks codé comme source de vérité.

## Le problème
Pour décrire un projet, Jarvis devine aujourd'hui sa stack avec son propre code
(`apps/atelier/src/shared/stacks.ts`) : 7 justes sur 19 sur nos vrais dépôts, et rien pour Swift,
Go ou Rust. Cette stack sert ensuite à l'icône, au choix mobile ou web pour Figma, aux serveurs MCP
proposés et aux sous-projets cochés d'office. En face, la fondation risque de recopier ce que le
code dit déjà, puis de se mettre à le contredire (« la fondation dit Riverpod, le code est en
Bloc »).

Carte « Le fonctionnement de Jarvis », ticket « Déduit ou écrit : ce que la fondation garde ».

## La décision
- **Ce que le code dit, l'IA le déduit à chaque session** en lisant le dépôt : stacks, langages,
  dépendances, structure. Jarvis ne devine plus rien par ses propres règles, et la fondation ne le
  recopie pas.
- **Ce que Jarvis exécute s'écrit dans `jarvis.yaml`**, proposé par l'IA, validé par Theo : le nom,
  les sous-projets (chemin et rôle), les commandes (installer, lancer, vérifier), la version des
  outils, les MCP (`.mcp.json` reste la source), les liens Figma, le parcours par type s'il diffère
  du défaut. **Pas de champ « stack »** : Jarvis n'exécute rien avec.
- **Ce que le code ne dit pas s'écrit en texte pour l'IA** : le produit, les conventions et le
  pourquoi des choix, les garde-fous, comment entrer et comment livrer.
- **Un texte de la fondation ne décrit jamais ce qui existe ; il dit ce qui doit être, et
  pourquoi.**
- Les usages de la stack d'aujourd'hui : mobile ou web vient de « où je vois le résultat » (champ
  déjà fixe) ; les MCP et les sous-projets sont proposés par l'IA de la mise en place ; l'icône
  garde une petite détection sans conséquence, neutre si inconnue.

## Quand la fondation et le code se contredisent
- **Pour le code neuf, la fondation gagne** : la session suit la règle écrite.
- **Le code existant reste tel quel** : une session ne réécrit pas en passant ce que son ticket ne
  demande pas.
- **La session qui voit l'écart le signale par un ticket proposé** (« migrer X », ou « la fondation
  a tort »), marqué « à accepter » ([017](017-le-parcours-une-session-par-etape.md)).
- **La deuxième passe de `review`** (les règles du projet) est le filet : elle refuse du code neuf
  qui ne suit pas la fondation, et signale une fondation en retard sur ce que le ticket a changé.
  C'est l'IA qui relit, pas du code de Jarvis qui compare.

## Pourquoi
- L'IA connaît tous les écosystèmes ; un catalogue codé n'en connaîtra jamais assez.
- Ce qui n'est pas recopié ne peut pas dériver.
- Une fondation qui prescrit donne une réponse nette en cas de conflit ; une fondation qui décrit
  laisse deux vérités face à face.

## Ce qu'on accepte
- Chaque session paie la lecture du dépôt qui la concerne.
- L'écran de Jarvis ne montre plus de stack déduite par lui ; il montre ce que `jarvis.yaml` dit.
