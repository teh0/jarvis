# 01: Le champ « Livraison » de la fiche projet

**What to build:** la fiche projet gagne un champ de texte libre « Livraison » : comment ce
projet part en prod, ce que l'agent fait seul, ce qu'il demande, quand c'est fini, s'il a un
numéro de version et sa règle, le ton et les langues des notes de store. On le lit et l'écrit
dans Réglages › Projets › Fiche ; la session de livraison (et la démo) le lisent par
l'outil qui lit la fiche.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Décisions :** [L'agent de livraison](../../livraison/issues/03-l-agent-de-livraison-du-clic-a-la-fin.md),
[Remplir le champ Livraison](../../livraison/issues/04-remplir-le-champ-livraison.md),
[Le numéro de version](../../livraison/issues/08-le-numero-de-version.md).

- [ ] Le champ s'affiche après « Garde-fous », avec une aide qui dit ce qu'on y écrit.
- [ ] Il s'enregistre à la main et se relit ; une fiche existante garde ses autres champs.
- [ ] L'outil de lecture de la fiche le rend ; « (non dit) » s'il est vide.
- [ ] Aucun secret en clair n'y est accepté, comme les autres champs.
