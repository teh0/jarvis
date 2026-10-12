# Benchmark — `foundation-update`

Lus en entier : Matt `engineering/retro`, `engineering/pr`, `productivity/handoff` ; Superpowers
`finishing-a-development-branch`. Aucun n'a d'équivalent direct : personne ne fait évoluer une
fondation à la fin d'un ticket. On prend des morceaux.

| Source | Ce qu'elle fait | Ce qu'on reprend | Ce qu'on laisse, et pourquoi |
|---|---|---|---|
| Matt `retro` | Après une session, propose des changements à l'environnement de l'agent (navigation, contrôles automatiques, règles de relecture, `AGENTS.md` maigre, no-ops) | Une règle qui compte se vérifie (lint, test) plutôt que s'écrire : on le signale en ticket proposé ; `AGENTS.md` réservé au socle, le reste dans sa pièce ; chasser les lignes qui ne changent rien | Lire les transcripts et juger le déroulé : c'est `retro`. Ici on lit le diff, pas la session |
| Matt `pr` | Corps de PR : résumé visuel, preuves avant/après, porte à sens unique ou non, rayon d'impact | L'idée qu'une PR porte sa propre explication : la mise à jour de la fondation part dans la PR du ticket, visible à la relecture | Le gabarit de PR lui-même : Jarvis écrit la PR |
| Matt `handoff` | Compacte une conversation en document pour la session suivante ; ne recopie pas ce qui vit déjà ailleurs (specs, commits, diffs), y renvoie | « Ne pas dupliquer ce que le code, le diff ou le ticket disent » = notre « prescrire, jamais décrire » ; pas de secret | Le document de passation jeté dans `/tmp` : notre trace durable, c'est `.jarvis/` et le ticket |
| Superpowers `finishing-a-development-branch` | Fin de branche : tests verts, détecter le worktree, menu fusion/PR/garder, nettoyage | Travailler dans le worktree du ticket, ne rien pousser ni fusionner soi-même | Le menu et le nettoyage : Jarvis fait le dossier de travail et la PR (catalogue, ticket 08) |
| Glossaire « Leçon » (ancien mécanisme) | Une ligne `Leçon: …` en fin de résumé, cochée dans la PR, ajoutée au bout de `CLAUDE.md` | Rare par principe, une ligne, validée à la PR | Le bout de `CLAUDE.md` : la leçon va dans la pièce qu'elle corrige (carte, cadrage de la fondation) |

**Conclusion** : un skill neuf et court ; il lit le diff, propose le minimum dans `.jarvis/` en un seul commit `docs(jarvis): …` sur la branche du ticket, et dit « rien » quand rien n'a changé.
