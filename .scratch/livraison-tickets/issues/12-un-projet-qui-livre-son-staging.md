# 12: Un projet qui livre tout son staging

**What to build:** quand le champ Livraison dit qu'une livraison pousse tout le staging en prod
(appwin-v2 : les PR se fusionnent dans `dev`, la livraison est la PR `dev` → `main`), « À
livrer » montre les tickets déjà en staging tous cochés d'office, sans case à décocher, et la
livraison suit ce chemin (staging puis prod dans ses étapes).

**Blocked by:** 05.

**Status:** ready-for-agent

**Décisions :** [L'historique des livraisons](../../livraison/issues/07-l-historique-des-livraisons.md) (chaque
projet définit ce qu'est une livraison).

- [ ] Le champ Livraison suffit à basculer un projet dans ce mode ; aucun réglage de plus.
- [ ] Les tickets fusionnés dans la branche de staging apparaissent dans « À livrer », cochés d'office.
