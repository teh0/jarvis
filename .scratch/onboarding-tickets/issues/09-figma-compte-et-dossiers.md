# 09: Figma : le compte, les équipes, les dossiers cochés

**What to build:** Réglages › Comptes › Figma : un jeton personnel en lecture seule, chiffré par `safeStorage`, et les équipes ajoutées par leur lien. Dans le tunnel, les dossiers Figma de ces équipes (`/v2/teams/:id/folders`, `/v2/folders/:id/files`) se cochent ; leurs fichiers deviennent les fichiers Figma du projet. « Coller un lien… » reste possible.

**Blocked by:** 03.

**Status:** superseded — remplacé par 18 (Figma : l'affichage et l'accès MCP)

**Décisions :** [Figma : le compte, puis les projets](../../onboarding/issues/08-figma-le-compte-et-les-projets.md), [L'API et le MCP de Figma](../../onboarding/issues/09-l-api-et-le-mcp-de-figma.md).

- [ ] Le jeton n'est jamais écrit en clair ; un jeton expiré se dit et se remplace.
- [ ] Les dossiers cochés rattachent leurs fichiers au projet.
- [ ] Sans compte connecté, l'étape propose de le connecter ou de coller un lien.
