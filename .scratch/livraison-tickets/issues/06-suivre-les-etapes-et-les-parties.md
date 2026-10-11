# 06: Les étapes d'une livraison, partie par partie

**What to build:** la session de livraison rapporte ses étapes (fusionner, numéroter, tag,
build, publier, déployer…) avec leur état et leur durée, rangées par **partie** du projet (app,
backend, back-office) : celles **vraiment déployées**, lues dans ce que la CI a fait, pas
seulement les dossiers touchés. Elle suit le déploiement par les outils de Connexions (Codemagic
par son API, GitHub Actions par `gh`). Le bloc « Livraison en cours » montre « Étapes 2/4 » en
lignes d'étape ; en tableau, une carte porte l'étape en cours et sa durée.

**Blocked by:** 05.

**Status:** ready-for-agent

**Décisions :** [Codemagic : MCP ou API](../../livraison/issues/01-codemagic-mcp-ou-api.md),
[L'historique des livraisons](../../livraison/issues/07-l-historique-des-livraisons.md) ; maquettes
`prototype/a-livrer` et `prototype/historique-livraisons`.

- [ ] Un outil de la session écrit une étape (partie, nom, détail technique, état, durée, note).
- [ ] Les étapes sont des rappels gris ; seule une étape en échec est rouge, et ouverte d'office.
- [ ] Un ticket qui touche du code partagé fait apparaître toutes les parties que la CI a redéployées.
- [ ] Une livraison est « faite » quand le champ Livraison le dit (chez Basta : sur TestFlight et la piste interne) ; ce qui reste à la main s'affiche (« À publier dans les consoles »).
