# Comment un ticket fait évoluer la fondation

Type: grilling
Status: resolved
Assignee: Theo
Blocked by: 08

## Question

Quand un ticket change ce que la fondation décrit (une stack, une commande, un choix, une leçon
apprise), qui propose la mise à jour, à quel moment du workflow, et comment Theo la voit et
l'accepte dans la PR ? Aujourd'hui seule la **Leçon** évolue (une ligne cochée à la PR, au bout de
`CLAUDE.md`) ; le « manifeste mis à jour en fin de ticket » décidé le 2026-10-11 n'a jamais été
construit. Qu'est-ce qui empêche la fondation de gonfler ou de dériver ?

Point de départ proposé (Theo, 2026-10-12, à valider en séance) : c'est l'IA qui met la fondation à
jour, dans la même PR que le changement ; ce qui se déduit du code n'a pas à l'être (voir « Déduit
ou écrit ») ; et Jarvis compare le code et la fondation à la PR pour signaler un oubli.

Fait à garder en tête (« Déduit ou écrit », décision 018) : le filet d'une fondation en retard sur
le code est la deuxième passe de `review`, c'est l'IA qui relit, pas Jarvis qui compare ; et un
texte de la fondation ne décrit pas ce qui existe, il prescrit, ce qui limite ce qu'il y a à mettre
à jour.

Fait à garder en tête (« Le parcours de mise en place d'un projet ») : une fondation change par
deux chemins. Par ta décision, d'un coup (le produit pivote, l'archi change) : tu relances `setup`
sur la pièce, il réécrit avec toi, par une PR. Par le travail, au fil de l'eau : c'est l'objet de
ce ticket (`foundation-update` dans la PR du ticket).

## Answer

2026-10-12 : par une étape `foundation` (skill `foundation-update`) entre la relecture acceptée et la démo : elle lit le diff, le ticket et ses `Choice:`, et fait un seul commit `docs(jarvis): …` sur la branche du ticket, ou rien (« unchanged »). La fondation change donc dans la PR du ticket. Un gros changement (le produit pivote) : elle recommande de relancer `setup` sur la pièce.
