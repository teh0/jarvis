# 07: Les serveurs MCP : l'étape du tunnel, l'onglet du projet, et les mots

**What to build:** **Priorité de Theo.** Renommer : « MCP » pour les serveurs MCP (onglet du projet ex-« Connexions », page de la barre latérale, étape « Les serveurs MCP »), « Comptes » pour le groupe GitHub des réglages, « Sous-projets » pour l'onglet ex-« Périmètres » ; la page du projet suit l'ordre du tunnel (Sous-projets, Outils de l'IA, MCP, Fiche, Figma). Puis l'étape du tunnel : Les serveurs MCP trouvés dans le projet (secret en clair en rouge, « Passer en variable ») et ceux proposés pour sa stack, cochables ; le jeton d'un serveur ajouté va toujours dans une variable d'environnement dont on donne le nom, jamais dans un fichier.

**Blocked by:** 03.

**Status:** todo

**Décisions :** [Les connexions et les skills](../../onboarding/issues/05-connexions-et-skills-a-l-etape-3.md).

- [ ] « Passer en variable » réécrit l'entrée du `.mcp.json` avec `${VAR}` et dit où mettre la valeur.
- [ ] Un serveur proposé coché s'ajoute au `.mcp.json` du projet.
- [ ] L'inventaire des connexions reflète le changement.
