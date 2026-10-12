# Le skill review, sur le commit d'implement

Type: prototype
Status: resolved
Assignee: Theo
Blocked by: 14

## Question

Écrire `skills/review/SKILL.md` (en anglais, sur le modèle de `cleanup`, `plan` et `implement`) et le
lancer seul sur le commit `a3cae8e7` qu'`implement` a laissé dans le dossier d'essai Basta (au-dessus
de `f7643038`, ticket et plan dans `.ticket/ticket.md`). Il reprend Superpowers
`requesting-code-review` et son `task-reviewer-prompt.md` (conformité au plan, puis qualité) et Matt
`/code-review` (deux axes en parallèle : les règles du dépôt, et ce que le ticket demandait). Ce qui
se décide ici : contre quoi il relit (le plan, les « fini quand », les conventions du projet), s'il
corrige lui-même ou renvoie à `implement`, la forme de son verdict (accepté, à corriger avec la liste),
combien d'allers-retours avant d'arrêter, et s'il relit aussi les lignes `Choice:`. Essai seul, juste
pour voir qu'il tourne ; le jugement se fait à l'essai du parcours complet.

## Answer

Theo, 2026-10-12.

### Le benchmark

Lus en entier : Superpowers `requesting-code-review` (avec `code-reviewer.md`),
`subagent-driven-development/task-reviewer-prompt.md`, `receiving-code-review`,
`finishing-a-development-branch` ; Matt `code-review`.

| Ce qu'ils font | Repris | Laissé, et pourquoi |
|---|---|---|
| SP : relire contre le plan (manque, en trop, mal compris), puis la qualité | Oui, deux passes dans cet ordre | |
| Matt : deux axes, les règles du dépôt et ce que le ticket demandait, rendus séparément pour que l'un ne cache pas l'autre | Oui, rendus séparément | Deux sous-agents en parallèle : nos diffs sont petits et `review` est déjà une session neuve (choix de Theo) |
| Matt : une base de défauts (Fowler) quand le dépôt ne dit rien, la règle du dépôt l'emporte | Une base courte (test qui ne prouve rien, erreur avalée, logique dupliquée, nom trompeur, abstraction inutile) | La liste complète des douze odeurs : longue pour nos diffs |
| SP : la spec est une vision ; son silence n'autorise pas à casser ce qu'une personne attend | Oui | |
| SP : « Declined to judge », tout ce qui est écarté est dit | Oui, « Écarté » | |
| SP : ne pas croire le rapport ; ne pas relancer les tests déjà montrés, un test ciblé seulement sur un doute | Oui | |
| SP : lecture seule, aucun sous-agent | Oui | |
| SP : Critical / Important / Minor, `file:line`, pourquoi, comment corriger | Important / Mineur | Critical et Important mènent au même verdict chez nous |
| SP : relever ce qui est bien fait | Non | Personne ne lit la relecture pour se rassurer ; `implement` n'a besoin que de la liste |
| SP : verdict « prêt à fusionner : oui / non / avec corrections » | Accepté / À corriger / À trancher | « À trancher » renvoie à Theo ce qui n'est pas pour `implement` |
| SP `receiving-code-review` : vérifier chaque retour avant de l'appliquer, contester s'il est faux | Côté `implement`, déjà là (le chef tranche) | |
| SP `finishing-a-development-branch` : suite complète, puis fusionner, PR ou garder | Non | La suite tourne dans `implement` ; fusion et PR viendront avec `release` |

### Ce qui est décidé

- **`review` ne touche jamais au code** (choix de Theo). Il rend « À corriger » avec la liste
  numérotée, et `implement` en fait sa tâche suivante (`Tâche N : corrections de la relecture`,
  cinq cases). La correction est relue au tour suivant.
- **2 allers-retours, puis Theo** (choix de Theo) : au 3e tour, s'il reste un point Important, le
  verdict est « À trancher ».
- **Une seule relecture, en deux passes** (choix de Theo) : contre le ticket (chaque « C'est fini
  quand » avec sa ligne, chaque tâche, le hors périmètre, chaque `Choice:` tenu ou contesté, ce
  qu'une personne attend), puis contre les règles du projet.
- **Un verdict sur trois** : Accepté (les mineurs listés, sans bloquer), À corriger, À trancher
  (décision produit, cause du plan fausse, ou 3e tour).
- Écrit : `skills/review/SKILL.md` (commits `c1052ff`, `775933c`) ; `implement` reprend une liste
  « À corriger » (`c1052ff`).

### L'essai

Seul, sur le commit `8a59ffbc` qu'`implement` venait de laisser, sur le plan au nouveau format
(plutôt que l'ancien `a3cae8e7`, fait sur l'ancien plan) : 1 min 04, 8 tours, 0,62 $.

- Rien touché : arbre propre, aucun test relancé.
- Chaque « C'est fini quand » relié à sa ligne et à son test, avec un vrai contrôle hors du diff :
  `init()` est bien appelé à chaque ouverture de la création, et le chemin « repas seuls » n'est
  pas concerné.
- Règles du projet vérifiées dans `CLAUDE.md` : correction à la cause, style des tests, commit.
- Deux points écartés (dont un hors périmètre du plan), deux mineurs justes (aucun test de bout en
  bout « à la quantité 1 », un test qui regarde l'état interne). Verdict : **Accepté**.
- **Un défaut, corrigé** (`775933c`) : les intitulés du verdict étaient en anglais dans un ticket
  en français.
- Pas encore vus : « À corriger » et le retour vers `implement`. Ils se verront à l'essai du
  parcours complet.
