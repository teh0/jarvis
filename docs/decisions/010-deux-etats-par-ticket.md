# 010 · Deux états par ticket : le tien, et celui de l'IA

**Adoptée.** 2026-10-10. Renverse les colonnes de [002](002-le-ticket-est-lunite.md) et la
disposition de [008](008-la-disposition.md).

## Le problème
Le tableau a eu deux formes. D'abord des colonnes de gestion dérivées (à faire / en cours / à
relire / fait), puis les phases de l'IA elles-mêmes (brut → plan → implémentation → relecture →
déploiement, commit `feb827b`). La seconde a l'air plus précise. Mais elle lie l'écran au
workflow : ajouter une étape au workflow, c'est ajouter une colonne. Et elle ne répond pas à la
seule question qu'on pose au tableau : **où a-t-on besoin de moi ?**

Theo l'avait dit dès le début du projet (issue #10) : l'état d'un ticket pour la gestion de
projet et son état dans le workflow IA sont deux choses. Le code s'en était éloigné.

## La décision
Un ticket porte **deux états**, qu'on ne mélange pas.

**L'état de gestion** décrit ce que *toi* tu as à faire. Il donne les colonnes du tableau, et ces
colonnes ne changent jamais, quel que soit le workflow :

| Colonne | Ce qu'elle veut dire |
|---|---|
| **À faire** | personne n'y touche encore |
| **En cours** | l'IA travaille, tu n'as rien à faire |
| **T'attend** | l'IA est bloquée sur une question |
| **À vérifier** | la démo est prête, à toi de regarder |

*Précisé le 2026-10-10* : une fois la PR ouverte, le ticket sort du tableau, dans le groupe
**Livrés** de la liste ([015](015-la-fin-dun-ticket.md)).

**La progression** décrit où en est le *workflow*. Elle s'affiche dans la carte, comme une barre
d'étapes (« superpowers · 3/5 · tests »). Chaque workflow a ses étapes, et l'atelier ne les
connaît pas : il les lit (voir [011](011-les-workflows-se-branchent-par-une-fiche.md)).

**Les onglets d'un ticket sont fixes eux aussi** : Ticket, Plan, Journal, Démo. Chaque workflow
dit quel fichier remplit quel onglet. On retrouve toujours le même écran.

**L'arbre des agents a sa place dans le ticket** : la session principale à la racine, et les
sous-agents qu'elle délègue en dessous. Il ne dépend d'aucun workflow, puisque c'est Claude Code
qui lance les sous-agents.

*Précisé le 2026-10-10* : l'arbre est devenu le **fil en direct**, un onglet du ticket — une ligne
par événement, une couleur par agent, lu dans les transcriptions de Claude Code. Même principe,
aucun workflow à connaître, et on y voit aussi ce que chacun fait.

*Précisé encore le 2026-10-10* : la liste plate était illisible. Le fil n'est plus un onglet du
ticket mais la **vue lisible** de chaque session, l'autre mode de son onglet à côté du terminal :
un chapitre par skill, une carte par sous-agent, le détail replié.

## Ce qu'on accepte
La vue d'un ticket est à repenser. Ce document fixe ce qu'elle doit montrer, pas comment. Theo
n'est pas convaincu par la vue actuelle, et c'est un chantier à part.
