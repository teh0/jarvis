# Carte — la livraison dans l'atelier

Label : `wayfinder:map`

## Destination

Une liste de **tickets de l'atelier**, un par morceau livrable de la livraison, chacun appuyé sur les
décisions de cette carte. L'atelier les construit ensuite lui-même (mise au propre, superpowers,
démo, PR). La carte est finie quand plus rien n'est à décider avant d'écrire ces tickets.

## Notes

- Le vocabulaire est dans `GLOSSARY.md` : **Livraison**, **une livraison**, **À livrer**, **Fiche projet**.
- Chaque ticket se résout avec `/grilling` et `/domain-modeling`, sauf indication de son `Type:`.
- Tout ce qui se voit (colonne « À livrer », historique, cartes) suit `docs/design/langage.md`,
  appuyé sur `docs/recherche/ux-outils-dev.md` : les maquettes partent de là, pas d'une page blanche.
- Préférences de Theo pour cet effort : simple d'abord ; **aucune règle prédéfinie** dans l'atelier
  sur la façon de livrer — chaque projet l'écrit dans sa fiche, l'agent la lit et s'adapte.
  Parler simplement, une question par décision, une recommandation à chaque fois.
- Ce qui est **décidé au cadrage** (2026-10-11), et que les tickets ne rediscutent pas :
  - Une PR ouverte ne fait plus sortir le ticket du tableau : il attend dans une colonne
    **« À livrer »** (PR ouverte, ou fusionnée à la main, dans aucune livraison). Le groupe « Livrés » disparaît.
  - On y **coche plusieurs tickets**, puis **« Mettre en prod »** lance un **agent de livraison**
    qui met ce lot en prod en suivant le process du projet.
  - Ce lot s'appelle **une livraison** (« la livraison du 11 octobre ») ; le numéro de version en est
    une information facultative.
  - Le process vit dans la **fiche projet**, nouveau champ **« Livraison »**, en texte libre, rempli
    avec l'IA au premier besoin comme les autres questions de mise en place. Il dit aussi ce que
    l'agent peut faire seul et quand il s'arrête pour demander : aucune règle commune.
  - Les outils de déploiement (Codemagic…) se branchent par l'onglet **Connexions** du projet (des
    serveurs MCP) ; l'agent s'en sert pour suivre un déploiement.
  - La fiche projet **se met à jour** quand la réalité a changé (le comment : voir « La fiche
    projet qui se corrige toute seule »).

## Decisions so far

<!-- une ligne par ticket résolu -->

- [Codemagic : un serveur MCP, ou seulement une API ?](issues/01-codemagic-mcp-ou-api.md) : pas de MCP officiel ; l'API v3 suffit pour suivre un build par son tag (logs exceptés) ; `lexandro/codemagic-mcp` en lecture seule par défaut, sinon l'API en direct ; GitHub Actions : `gh` suffit.
- [L'agent de livraison, du clic à la fin](issues/03-l-agent-de-livraison-du-clic-a-la-fin.md) : session neuve dans un worktree à part ; c'est elle qui fusionne les PR cochées (ouvertes jusque-là) ; le reste — seul ou confirmé, quand c'est « en prod » — est dans la fiche ; états en cours / t'attend / échouée / faite ; une à la fois par projet ; une PR fusionnée à la main reste « À livrer ».
- [« Ne jamais toucher » ne contredit plus « Livraison »](issues/02-ne-jamais-toucher-sans-contradiction.md) : le champ devient « Garde-fous », pour tous les agents livraison comprise — rien qui cause des soucis en prod, l'exception d'un agent écrite avec son nom ; règle commune de l'atelier : ne pas casser ceux qui ont déjà le produit ; Basta corrigée. **Déjà construit** à la demande de Theo (commit « Garde-fous »).
- [La colonne « À livrer » et la sélection](issues/06-la-colonne-a-livrer.md) : un groupe (une colonne en tableau) après « À vérifier » ; on coche façon Linear, une barre « Mettre en prod » apparaît ; CI rouge, autre projet ou livraison en cours ne se cochent pas, une PR fusionnée à la main part d'office ; la livraison en cours se regroupe (ce qui part, les étapes, le reste). Maquette sur `prototype/a-livrer`.
- [Remplir le champ Livraison au premier besoin](issues/04-remplir-le-champ-livraison.md) : au premier « Mettre en prod », l'agent analyse le dépôt et propose les directives en carte ; Theo valide, rien ne part avant ; pas d'essai en plus. Chez Basta, fini = TestFlight et piste interne (écrit dans son champ). Un produit déployé en continu (le back-office de Basta) n'a rien de spécial : le champ dit que fusionner suffit.
- [Le numéro de version d'une livraison](issues/08-le-numero-de-version.md) : la version de l'app à monter pour TestFlight ; l'atelier propose (une feature → 1.3.0, que des bugs → 1.2.2) sur le bouton, on peut changer, le clic vaut accord ; le champ Livraison dit si le projet a un numéro et sa règle (un web déployé à la fusion n'en a pas).
- [La fiche projet qui se corrige toute seule](issues/05-la-fiche-qui-se-corrige.md) : elle ne se corrige plus seule — l'agent propose en carte et attend l'accord de Theo ; il propose quand la fiche n'a pas marché et qu'il a trouvé ce qui marche, ou qu'un piège daté a disparu ; un historique avec « Revenir à cette version ».
- [L'historique des livraisons](issues/07-l-historique-des-livraisons.md) : une troisième vue « Livraisons » de la page Tickets ; une section par livraison, ses tickets, une ligne par partie du monorepo (numéro facultatif, état, étapes) ; chaque projet définit ce qu'est une livraison dans son champ (appwin-v2 : pousser le staging en prod) ; un dépôt muet fait poser des questions ; les parties montrées sont celles vraiment déployées. Maquette sur `prototype/historique-livraisons`.
- [Ce qui part sans ticket](issues/09-ce-qui-part-sans-ticket.md) : la livraison le montre, en ligne « Hors ticket » (commits et PR), calculé sans IA depuis la dernière livraison.
- [Vérifier la rétrocompatibilité](issues/10-verifier-la-retrocompatibilite.md) : l'agent qui code écrit une ligne « Rétrocompatibilité » dans chaque PR ; l'agent de livraison la relit, fait partir le backend avant l'app, et s'arrête pour demander si une PR dit que quelque chose casse.
- [Les notes de livraison](issues/11-les-notes-de-livraison.md) : l'agent rédige le texte « Nouveautés » depuis les tickets, public donc sans rien de technique, ce que l'utilisateur gagne plutôt que « amélioration des performances » ; bouton Copier ; ton et langues dans le champ du projet.

## Not yet specified

_Plus rien : la carte est dégagée (2026-10-11)._ Les tickets à construire : `.scratch/livraison-tickets/`.

## Out of scope

<!-- travail écarté de cet effort -->

- **L'onboarding d'un projet** : à la création d'un projet, remplir toute sa fiche (lancer, entrer,
  vérifier, garde-fous, livraison…) au lieu d'attendre le premier besoin. Theo veut en faire un
  gros point à part, après cette carte (2026-10-11).
- **Le code en anglais** : tout l'atelier (noms, commentaires, colonnes de la base, outils MCP)
  passe en anglais, en une passe complète à part, le glossaire servant de dictionnaire. Les
  textes de l'écran restent en français. Décidé par Theo le 2026-10-11 ; d'ici là, le code neuf
  suit le français du code existant pour ne pas mélanger.
