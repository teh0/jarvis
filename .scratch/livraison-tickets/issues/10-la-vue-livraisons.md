# 10: La vue « Livraisons »

**What to build:** une troisième vue de la page Tickets, « Livraisons », à côté de Liste et
Tableau : une section par livraison, la plus récente d'abord (icône du projet, nom, état,
« 1 feature · 2 bugs », durée, depuis quand), ses tickets avec les parties qu'ils touchent, une
ligne « Hors ticket » pour ce qui part sans ticket, puis une ligne par partie (numéro facultatif,
état, étapes repliables). La page d'un ticket livré dit « Livré · 1.3.0 · 11 oct. », avec un
lien vers sa livraison.

**Blocked by:** 06.

**Status:** ready-for-agent

**Décisions :** [L'historique des livraisons](../../livraison/issues/07-l-historique-des-livraisons.md),
[Ce qui part sans ticket](../../livraison/issues/09-ce-qui-part-sans-ticket.md) ; maquette
`prototype/historique-livraisons`.

- [ ] « Hors ticket » liste commits et PR partis depuis la dernière livraison, moins ceux des tickets ; calculé sans IA, testé.
- [ ] Une livraison échouée ouvre d'office les étapes de la partie en échec.
- [ ] Le choix de vue se retient, comme Liste et Tableau.
