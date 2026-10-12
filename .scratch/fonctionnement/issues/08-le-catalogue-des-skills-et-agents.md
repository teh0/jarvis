# Le catalogue des skills et agents de Jarvis

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

Quels skills et quels agents composent le workflow 100 % Jarvis (décision 016), de la demande à la
PR, et au-delà (démo, livraison, mise en place) ? Pour chacun : ce qu'il fait en une phrase, ce
qu'il reçoit, ce qu'il produit, qui le lance (un autre skill, Jarvis, Theo), quand il s'arrête pour
Theo, et ce qu'on reprend de Superpowers (plan, sous-agent neuf par tâche, journal `Ruling:`,
autonomie) ou de Matt Pocock (grilling, TDD, relecture en deux axes, routeur). Les étapes du
workflow, ce sont ces skills.

On part de ce qui existe (« Jarvis sous le capot ») : nettoyage, workflow, démo, PR, livraison,
création, import ; les `methods/` d'aujourd'hui sont des skills qui s'ignorent.

L'étalon : un ticket de support entre, un résultat prouvé sort, sans Theo.

## Après

Chaque skill du catalogue s'écrit ensuite **un à la fois**, en prototype : lancé seul dans un
terminal Claude sur un vrai ticket, jugé sur son transcript, avant le suivant (voir les Notes de la
carte).

## Answer

Theo, 2026-10-12 :

- **Le catalogue**, des petits skills enchaînés, écrits en anglais (l'IA les lit ; l'écran reste en
  français), rangés par moment :

  | Moment | Skill | Reçoit → produit | Repris de |
  |---|---|---|---|
  | Entrée | `triage` | ta demande → un ticket prêt (type, critères, preuve attendue) | `methods/cleanup.md`, Matt `/triage` |
  | Concevoir | `grilling` | ticket flou → décisions écrites | existe |
  | | `plan` | ticket → plan en tâches, chacune avec sa preuve | Superpowers `writing-plans`, Matt `/to-tickets` |
  | Construire | `implement` | plan → code + journal (`Ruling:`), un sous-agent neuf par tâche | Superpowers `subagent-driven-development`, Matt `/implement` |
  | | `tdd` | tâche → test rouge puis vert | les deux |
  | | `debug` | bug → cause + test de non-régression, boucle courte d'abord | Superpowers `systematic-debugging`, Matt `/diagnosing-bugs` |
  | Vérifier | `review` | diff → retours sur deux axes : la fondation, le ticket | Matt `/code-review`, Superpowers `requesting-code-review` |
  | | `demo` | ticket + app → preuves ; skill, mais lancé par Jarvis depuis sa file | `methods/demo.md`, `skills/simulator` |
  | Sortir | `foundation-update` | diff + journal → modifications de `.jarvis/` et leçon, dans la PR | nouveau |
  | | `release` | tickets à livrer → livraison | `methods/release.md` |
  | Mise en place | `setup` | une idée ou un dossier → la fondation ; un skill, deux départs | `methods/creation.md` |
  | Après coup | `retro` | transcript d'un ticket qui a dérapé → corrections des skills ou de la fondation ; dès le début | Matt `/retro`, Superpowers `diagnosing-superpowers` |

- **Agents** (sous-sessions neuves) : `implementer` (une tâche), `reviewer` (des yeux neufs),
  **`answerer`** : un skill qui a une question la pose d'abord à lui ; il répond depuis la fondation
  et les décisions prises, et ne remonte à Theo que les vrais choix (l'irréversible, l'inédit).
- **Laissés de côté** : `using-git-worktrees`, `finishing-a-development-branch` (Jarvis fait le
  dossier de travail et la PR), `brainstorming` (couvert par `triage` + `grilling`),
  `executing-plans` (doublon), `writing-skills` (outil pour nous). Le routeur (`using-superpowers`,
  `ask-matt`) devient le socle commun, pas un skill.
- **L'enchaînement** : Jarvis fixe les **moments** (la session d'entrée, celle du ticket, la démo, la
  livraison, la mise en place) et ce qu'on attend en sortie ; dans un moment, l'IA suit un **chemin
  par défaut** écrit dans le rôle et appelle `grilling`, `debug`, `tdd` quand il le faut.
- **Un chemin par type**, décidé à l'entrée par `triage` : feature `plan` → `implement` → `review` ;
  bug `debug` → `implement` → `review` ; partout `grilling` si flou, puis `demo` et
  `foundation-update`. **Personnalisable par projet** (Theo) : les chemins se règlent dans les
  paramètres du projet — donc dans `jarvis.yaml`, défaut de Jarvis sinon (à reprendre dans « Les
  champs de jarvis.yaml »).
- **Le premier skill écrit** : `triage`, essayé sur 3 ou 4 vraies demandes de support ; puis `plan`,
  `implement`, `review` sur un même ticket mené au bout.

Renommé ensuite (« Le skill cleanup ») : `triage` devient **`cleanup`** ; ce que fait le triage de Matt va dans `plan`.

Revu ensuite (« Le skill plan ») : plus de chemin propre aux bugs. `cleanup` → `plan` → `implement` → `review` pour tous ; `debug` devient une méthode que `plan` et `implement` appellent.
