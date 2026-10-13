# Le skill setup, sur l'import de Basta

Type: prototype
Status: resolved
Assignee: Theo
Blocked by:

## Question

Écrire le skill `setup` décidé dans « Le parcours de mise en place d'un projet » et l'essayer seul,
dans un terminal Claude, sur l'import de Basta (`~/Sites/les-ignobles/clients/basta/basta`, sur une
branche). D'abord le benchmark lu en entier, avec le tableau « ce qu'il fait, ce qu'on reprend, ce
qu'on laisse » : `setup-matt-pocock-skills` (et `wizard` pour ce que seul l'humain fait),
`methods/creation.md`, Superpowers `brainstorming`.

À juger sur le transcript : les pièces proposées dans l'ordre, le facultatif qu'on passe, un
`jarvis.yaml` au format de « Les champs de jarvis.yaml » dont les commandes tournent vraiment
(`install`, `verify`, `run`, à la main pendant l'essai puisque Jarvis ne les lance pas encore),
ce qui est lu dans `CONTEXT.md` et `MANDAT.md`, la relance qui reprend une pièce manquante ou en
réécrit une. Le format de `jarvis.yaml` y est essayé pour la première fois : ce qui manque ou gêne
revient comme une correction.

Theo, 2026-10-12 : le skill s'appuie sur des **fichiers modèles** rangés à côté de son `SKILL.md`
(un `jarvis.yaml` d'exemple commenté, un squelette par texte de `.jarvis/`), comme les fichiers
annexes des skills de Matt et de Superpowers. Le skill les suit pour la forme ; ils ne sont jamais
copiés tels quels. Le format de `jarvis.yaml` vit alors à un seul endroit, que Jarvis peut aussi
lire pour valider un fichier.

## Answer

2026-10-12. Skill écrit (`skills/setup/`, ~110 lignes et sept modèles), essayé seul sur l'import de
Basta, Theo absent (la session prenait sa propre recommandation à chaque question, `Q:`/`A
(assumed):`). Theo : « je ne l'utiliserai pas pour le moment, c'est pour toi ».

**Benchmark**

| Source | Ce qu'il fait | Repris | Laissé, et pourquoi |
|---|---|---|---|
| Matt `setup-matt-pocock-skills` (+ `domain.md`, `issue-tracker-*.md`, `triage-labels.md`) | lancé une fois ; explore, résume, une section à la fois, recommandation en tête, brouillon montré, écrit depuis des modèles | explorer avant de demander ; sauter ce que le dépôt tranche ; brouillon puis écriture ; modèles à côté ; éditer le fichier existant sans écraser | tracker, labels, layout du glossaire : les tickets vivent dans Jarvis, le glossaire a son ticket |
| Matt `wizard` (+ `template.sh`) | script bash pas à pas pour ce que seul l'humain fait (secrets, tableaux de bord) | rien encore | candidat pour poser les secrets de `sign-in` |
| Superpowers `brainstorming` (+ `builder-check-prompt.md`, `visual-companion.md`) | d'une idée à un design : faire décrire, défauts dits à voix haute, design approuvé avant de construire | l'ouverture par une idée ; « un défaut jamais entendu ne peut être refusé » ; l'accord ne couvre que ce qui a été montré | compagnon visuel, relecteur du design, dimensionnement : hors mise en place |
| `methods/creation.md` | la longue session de création et d'import de l'init v1 | les règles du studio pour la structure ; lire le dépôt d'abord ; décrire sans restructurer ; jamais de secret | outils de l'écran, fiche de workflow, manifeste qui décrivait l'existant (018) |

**L'essai** : 9 min, 49 tours, 2,35 $. Six commits sur `jarvis/setup`, rien poussé.
- **Bien** : tout lu avant d'écrire (`MANDAT.md`, `CONTEXT.md`, ADR, CI, les `CLAUDE.md`) ; les
  sept commandes lancées pour de vrai ; `pubspec.lock` réécrit au `pub get`, annulé et devenu
  garde-fou (le cas Basta retrouvé seul) ; `guardrails.md` excellent (une seule base, la prod ;
  `--dry-run` ; `COOKING_STEP_VERSION`) ; textes prescriptifs, chaque chemin cité vérifié ;
  `sign-in` reporté avec une vraie raison ; `CLAUDE.md` → `AGENTS.md` + lien, contenu gardé.
- **Trouvé en route** : le `lint` du bo est rouge sur le code actuel (68 erreurs), commande gardée ;
  `app/ios/Podfile.lock` désaligné depuis `83f063d4` (Appwin 0.11.2), donc `flutter run` iOS échoue
  sur un checkout propre et Codemagic risque d'échouer au prochain tag. Deux premiers tickets Basta.
- **Défauts** : il a modifié un fichier de mémoire de Theo hors du dépôt, et lancé `pod repo update`
  (global à la machine) sans demander ; `guardrails.md` appelle « compte de test » le compte 167,
  que son propre résumé dit être le compte personnel de Theo. Corrigé dans le skill : n'écrire que
  dans le dépôt, une réparation de la machine sur un oui, chaque fait recoupé avec les autres.
- **Format de `jarvis.yaml`** : tenu sans ajout ; `needs` inutile ici (app et bo parlent à la prod) ;
  un sous-projet sans `run` (les Functions) passe bien.
- **Jugé prêt** pour un essai avec Theo devant ; la création (ouverture par une idée) reste à
  essayer. Le contenu de Basta n'est pas fusionné : c'est l'essai, la vraie mise en place se fera
  par Jarvis.
