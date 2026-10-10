# 013 · Ce qui reste dans l'atelier, ce qui part dans le dépôt

**Adoptée.** 2026-10-10. Renverse la règle de [001](001-une-app-desktop-electron.md) (« l'app est une
vue, les tickets restent sur GitHub »).

## Le problème
La règle de 001 voulait que l'app ne possède rien. Le code l'a abandonnée (commit `7fca45c`) : le
ticket et le plan vivent dans la base de l'atelier, et GitHub ne reçoit rien. C'était devenu vrai
sans être écrit. Il restait à dire ce qui sort de l'atelier, et sous quelle forme.

## La décision
**Le ticket vit dans l'atelier.** Sa demande, son plan, son journal, ses questions et sa démo
restent dans l'atelier.

**Les documents du workflow n'entrent pas dans le dépôt du client.** Superpowers committe son plan
dans `docs/superpowers/plans/`. Chez nous, il reste dans le dossier de travail du ticket, et
l'atelier le garde. Le dépôt du client ne reçoit que du code.

**La trace pour les humains, c'est la PR.** Toi dans six mois, un collègue ou le client, on arrive
par le code : `git blame` mène à la PR, pas à une issue. L'atelier écrit donc une PR complète : ce
que le client a signalé, la cause, la preuve (le test et la capture de la démo), et les décisions
prises sans toi. Pas d'issue de résumé en plus : ce serait le même texte à un endroit où personne
ne va.

**La trace pour l'IA, c'est une leçon, et seulement quand il y en a une.** Quand un ticket a appris
quelque chose de durable (« les quantités à 0 doivent être filtrées partout dans la liste du
batchcooking »), l'IA **propose** de l'ajouter au `CLAUDE.md` du projet. Tu l'acceptes ou tu la
refuses au moment de la vérification. La plupart des tickets n'apprennent rien de durable, et un
fichier qui grossit de bruit finit ignoré.

## Ce qu'on accepte
Si la base de l'atelier est perdue, l'historique des tickets l'est aussi. Le code et les PR restent.
La mémoire d'un projet qui apprend d'un ticket à l'autre est un chantier à part, à approfondir.
