# 015 · La fin d'un ticket : la démo, puis la PR

> **En partie remplacée** par [023](023-la-session-porte-le-ticket.md) : plus de démo automatique ni de file ; la personne teste ou lance la démo IA. La PR tient.

**Adoptée.** 2026-10-10. Complète [010](010-deux-etats-par-ticket.md), [012](012-une-fiche-par-projet.md)
et [013](013-ce-qui-reste-dans-latelier.md).

## Le problème
Le workflow s'arrête après le code. Le ticket passe en « À vérifier », mais il n'y a rien à
vérifier d'autre qu'un diff : ni la preuve que l'app fait ce que le client attendait, ni la PR.
C'est pourtant ce que Theo voulait dès le début : créer le ticket, puis revenir pour la preuve.

## La décision

**La démo se lance toute seule, dans une file d'attente.** Dès que le workflow a fini le code,
la démo du ticket se met en file. Une seule démo tourne à la fois : deux démos simultanées se
battraient pour le simulateur, ou pour le port du serveur web. Les autres attendent leur tour, et
le ticket le dit (« Démo · en file, 2e »). On peut en lancer une à la main pour la faire passer
devant. Plus tard, la fiche projet pourra dire combien de démos tournent en parallèle pour un
projet ; on commence à une.

**Une session neuve fait la démo.** Elle n'a pas vu le code s'écrire, comme un relecteur. Elle
suit notre propre skill de démo : la démo fait partie de ce qui est à nous
([011](011-les-workflows-se-branchent-par-une-fiche.md)).

**Un plan de vérification, puis les preuves.** La session écrit 3 à 6 étapes tirées du ticket
(« choisir 4 repas et 1 petit-déjeuner → la liste affiche 1 petit-déjeuner, sans ligne à 0 »), les
déroule sur le simulateur ou le navigateur, et laisse une capture par étape, avec ✓ ou ✗. Tout est
dans l'onglet Démo du ticket. Pour le mobile, l'appareil est diffusé dans un onglet du ticket par
l'outil `appareil` (serve-sim pour iOS, serve-emu pour Android) : on regarde la démo se faire en
direct, et on peut toucher. La vidéo du parcours viendra plus tard.

**La fiche projet se remplit au premier besoin.** La première démo d'un projet sans fiche pose ses
questions en cartes (comment lancer, où voir, comment entrer…), essaie la fiche, et l'enregistre
pour les fois suivantes. Le reste de [012](012-une-fiche-par-projet.md) tient.

**Une démo ratée retourne au code, une fois.** Une étape en ✗ est renvoyée au workflow (« l'étape
2 montre encore une ligne à 0 », avec la capture) ; il corrige, et la démo est rejouée. Au
deuxième échec, le ticket passe en « T'attend » avec l'étape ratée.

**La PR, quand tu valides.** Dans « À vérifier », « Valider et ouvrir la PR » pousse la branche et
crée une PR normale avec `gh`. Son corps : ce que le client a signalé, la cause, la preuve (tests,
étapes de démo ✓), et les décisions prises sans toi. Les captures restent dans l'atelier : GitHub ne
permet pas d'en joindre à une PR en ligne de commande. C'est aussi là que l'IA propose sa leçon pour
le `CLAUDE.md` du projet, à accepter ou refuser ([013](013-ce-qui-reste-dans-latelier.md)).

*Précisé le 2026-10-10* : le corps s'écrit depuis les données, sans session d'IA (le dernier résumé
du workflow, la spec, le journal, la démo, `git log`), et reste modifiable avant l'envoi. La leçon
est une ligne `Leçon: …` que la fiche demande seulement quand il y a quelque chose de durable ; sa
case est décochée par défaut. Une fois la PR ouverte, le ticket sort du tableau, dans le groupe
**Livrés** de la liste.

*Précisé le 2026-10-10* : ce que le client attend s'écrit AVANT le code. La mise au propre
ajoute au ticket une section « Quand c'est réglé », seulement ce que la demande dit déjà vouloir
voir. La session de démo en tire son plan, et l'écrit après le ticket mais avant de lire le
travail du workflow ; elle peut ensuite y ajouter ce que le changement a pu casser, jamais en
retirer. Sinon, une demande mal comprise passait au vert partout : tests, relecture et démo
vérifiaient tous la même lecture du ticket.

## Ce qu'on accepte
Une file d'une seule démo ralentit quand beaucoup de tickets finissent en même temps. C'est le
prix de démos qui ne se marchent pas dessus, et la fiche projet pourra l'assouplir.
