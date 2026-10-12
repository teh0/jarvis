# Benchmark : le skill demo

Lu en entier le 2026-10-12 : `methods/demo.md`, `skills/simulator/SKILL.md`,
`apps/atelier/src/main/demo.ts` (`demoRole`, `demoKickoff`), les outils `demo_plan`, `demo_step`,
`device`, `preview`, `ticket_read` de `apps/atelier/src/mcp/server.mjs`, Superpowers
`verification-before-completion`, et notre forme maison (`skills/review`, `skills/cleanup`).
Matt `prototype` : écarté, il fabrique un brouillon jetable pour trancher une question de design,
rien à voir avec rejouer un parcours sur une app finie.

| Source | Ce qu'elle fait | Repris | Laissé | Pourquoi |
|---|---|---|---|---|
| `methods/demo.md` | La démo complète, en rôle injecté : lire le ticket, plan avant le workflow, fiche du projet, device/preview, une capture et un `demo_step` par étape, s'arrêter sans compte rendu | Le plan écrit AVANT de lire ce que le code a fait ; l'attendu reste celui du client ; une étape qu'on ne voit pas n'en est pas une ; ok / failed / blocked et leur note ; continuer après un échec, propager un blocage ; `device` d'abord ; laisser l'app dans l'état ; la table des excuses | La fiche du projet (Lancer, Voir, Entrer…) et ses outils `project_sheet_*` ; `workflow_read` ; les questions par `ask` | La fondation vit maintenant dans le dépôt : `jarvis.yaml` (`see`, `run`, `needs`, `url`) et `sign-in.md`. Le parcours écrit tout dans le ticket. La démo tourne seule : personne ne répond |
| `skills/simulator` | Piloter iOS (axe) et Android (adb) : lire l'arbre avant d'appuyer, capturer, prouver | Rien recopié : le skill y renvoie | Ses commandes | Un seul endroit pour piloter l'appareil ; simulator reste tel quel |
| `demo.ts` (rôle, kickoff) | Dit qui tu es, la liste des outils, le dossier des captures, l'ordre ticket → plan → reste | « Tu ne modifies jamais le code » ; le dossier des captures donné au démarrage ; la tentative 2 après un échec | La liste des outils | Jarvis la donne déjà ; le skill dit quoi en faire, pas leur inventaire |
| Superpowers `verification-before-completion` | Pas de « c'est bon » sans preuve fraîche, lue en entier ; table des excuses | La preuve fraîche : la capture prise maintenant, après le geste ; « devrait marcher » = non vérifié ; ne pas croire le rapport d'un autre agent | La loi de fer en capitales, les commandes de test, le red-green | Notre démo ne lance pas de tests : sa preuve, c'est l'écran. Le ton maison reste sobre |
| `skills/review`, `skills/cleanup` (forme) | Un seul métier, « What you don't do », sections numérotées, « Handing back » avec et sans outils, table finale | Toute la forme, en anglais | — | C'est la forme maison |

## Conclusion

1. Le fond vient de `methods/demo.md` : plan tiré du ticket avant tout, une capture par étape, ok / failed / blocked.
2. Ce qui change : la fiche cède la place à `jarvis.yaml` + `sign-in.md` (écrit et proposé par la démo s'il manque), et une sortie en message final quand il n'y a pas d'outil.
3. Superpowers n'apporte qu'une règle, la preuve fraîche ; simulator reste un skill à part, appelé par référence.
