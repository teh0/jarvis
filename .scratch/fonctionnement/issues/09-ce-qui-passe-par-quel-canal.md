# Ce qui passe par quel canal

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

Quelle règle décide où va une instruction : la consigne de la session (toujours vraie, courte), une
skill (un savoir-faire appelé quand il sert), le lint ou les tests (une règle qui doit tenir), la
fondation (ce qui est propre au projet) ? Et appliquée à l'existant : que deviennent les quatre
`methods/` (de 60 à 164 lignes, toujours collées), les consignes de la fiche de workflow, les
skills `grilling` et `simulator`, et l'outil Skill refusé à la création et à l'import ?

## Answer

2026-10-12 : la consigne d'une session est courte et ne dit que ce que Jarvis ajoute (où vit le ticket, comment finir, quels outils) ; la méthode est un skill chargé par la session ; ce qui est propre au projet est sa fondation, lue dans le dépôt ; ce qui doit tenir est lancé par Jarvis (`verify`). Les `methods/` ont leur skill (`demo`, `release`, `setup` pour la création) ; seul `methods/cleanup.md` est encore collé dans la consigne du nettoyage.
