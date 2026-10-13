# Benchmark — `release`

Lus en entier : `methods/release.md`, `apps/atelier/src/main/release.ts` (rôle, lancement), les outils
MCP `release_read` / `release_finish` ; Superpowers `finishing-a-development-branch` ; Matt `pr`,
`handoff`.

| Source | Ce qu'elle fait | Ce qu'on reprend | Ce qu'on laisse, et pourquoi |
|---|---|---|---|
| `methods/release.md` | La livraison d'aujourd'hui : lire, partie Livraison vide → proposer et attendre, garde-fous, ligne Rétrocompatibilité, fusionner, dérouler, suivre le déploiement par l'API, `release_finish` | **Tout le comportement**, tel quel : c'est la consigne du ticket | La « fiche projet » et `project_sheet_propose` : la manière de livrer vit dans `.jarvis/release.md`, un changement passe par un commit `docs(jarvis): release` sur main proposé à Theo |
| `release.ts` + `server.mjs` | Dossier de travail détaché sur main ; outils `release_read`, `ask`, `release_finish` (done/failed, une fois, un résumé obligatoire) | Les mêmes outils, nommés ; le résumé « parti, où, reste à faire à la main » | Rien : le câblage ne change pas, sauf que `release_read` devra lire `.jarvis/release.md` (question ouverte) |
| Superpowers `finishing-a-development-branch` | Tests sur l'arbre fusionné, base à confirmer, jamais de force-push, ne jamais `--force` un nettoyage | Vérifier sur l'arbre fusionné (`verify` de `jarvis.yaml`) avant de lancer la prod ; un push refusé veut dire que le distant a bougé : on enquête, on ne force pas | Le menu fusion/PR/garder et le nettoyage du worktree : Jarvis range le dossier |
| Matt `pr` | Section « Merge Danger » : porte à sens unique, rayon d'impact | Lire la PR comme un risque : ce qui casse pour une version installée = porte à sens unique, on s'arrête | Écrire des PR : elles existent déjà |
| Matt `handoff` | Passation pour une autre session | Le résumé final se lit seul : ce qui est parti, ce qui reste à la main | Le fichier dans `/tmp` |

**Conclusion** : `methods/release.md` traduit en skill, à comportement égal ; seule la source de la manière de livrer change (`.jarvis/release.md` au lieu de la fiche), plus la vérification sur l'arbre fusionné reprise de Superpowers.
