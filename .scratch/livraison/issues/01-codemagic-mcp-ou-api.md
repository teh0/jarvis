# Codemagic : un serveur MCP, ou seulement une API ?

Type: research
Status: resolved
Blocked by:

## Question

Pour qu'un agent de livraison suive un déploiement depuis l'onglet Connexions, de quoi dispose-t-on
pour Codemagic : un serveur MCP officiel ou communautaire, sinon une API REST, et que permet-elle de
LIRE sans rien lancer (état d'un build, l'envoi TestFlight / Google Play, le tag qui l'a
déclenché) ? Même question, plus brève, pour GitHub Actions (par `gh`), l'outil de déploiement le
plus probable des autres projets.

## Answer

Recherche : branche research/codemagic-mcp-ou-api, fichier docs/recherche/codemagic-mcp-ou-api.md

- **Codemagic n'a pas de serveur MCP officiel.** Il en existe six communautaires, tous jeunes et tenus par une seule personne.
- **Son API officielle suffit pour suivre une livraison sans rien lancer.** Elle retrouve le build par son tag, donne son état (en file, en build, en publication, fini, échoué…), le statut de l'envoi TestFlight et le statut de chaque étape, dont « publishing » (c'est ce qui couvre Google Play).
- **Les logs ne sont pas dans l'API documentée.** On ne les lit que par une ancienne route que Codemagic ne documente plus.
- **Le jeton est personnel** (réglages du compte Codemagic) et a tous les droits de ton rôle, sans version « lecture seule ». Il doit vivre dans une variable d'environnement de la connexion, jamais dans la fiche.
- **GitHub Actions est simple.** `gh run list/view/watch` lit l'état, le tag et les logs des étapes en échec. Le serveur MCP officiel de GitHub couvre aussi les runs, à condition d'ajouter le groupe `actions` (il n'est pas activé par défaut) et l'option `--read-only`.
- **Recommandation** : pour Codemagic, brancher dans Connexions `lexandro/codemagic-mcp`, le seul en lecture seule par défaut (il ne lance aucun build sans réglage explicite) et qui résume les logs. Si on ne veut pas dépendre d'un projet tenu par une seule personne, l'agent appelle l'API Codemagic lui-même avec le jeton. Pour GitHub, `gh` suffit déjà, rien à brancher.
