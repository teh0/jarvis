# 07: Le premier « Mettre en prod » d'un projet

**What to build:** quand le champ Livraison est vide, la session de livraison lit le dépôt (CI,
scripts, tags, fichier de version, README) et **propose** le champ par la carte de modification
de fiche ; si le dépôt ne dit rien de sa mise en prod, la carte pose les questions à la place.
Elle relit aussi les Garde-fous et propose de corriger ce qui contredit la livraison. **Rien ne
part** (aucune fusion, aucun tag) avant l'accord de Theo ; ensuite la livraison continue.

**Blocked by:** 04, 05.

**Status:** ready-for-agent

**Décisions :** [Remplir le champ Livraison](../../livraison/issues/04-remplir-le-champ-livraison.md),
[Garde-fous](../../livraison/issues/02-ne-jamais-toucher-sans-contradiction.md),
[L'historique des livraisons](../../livraison/issues/07-l-historique-des-livraisons.md) (dépôts muets).

- [ ] Sur Basta, la proposition décrit ses trois parties (app par tag et Codemagic, back-office à la fusion, backend à la main) et cite les fichiers lus.
- [ ] Sur un dépôt sans CI ni script, la carte pose des questions au lieu de proposer.
- [ ] Refuser la proposition arrête la livraison sans rien avoir fusionné.
