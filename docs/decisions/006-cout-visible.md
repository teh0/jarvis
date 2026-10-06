# 006 · Le coût est visible par ticket et par agent

**Adoptée.** Octobre 2026.

## Pourquoi
Une chaîne autonome dépense sans qu'on regarde. Mesuré en début de projet : **~0,40 $ de prompt
système par session fraîche** avec la surface MCP et skills installée sur la machine. Sur une
chaîne à vingt sessions, c'est le poste le plus bête.

Et les voies du routeur n'ont pas le même prix : un cadrage complet coûte environ **quatre fois**
une correction de bug. Sans le chiffre, impossible d'arbitrer.

## La décision
Deux niveaux, parce que les questions sont différentes :

- **Par ticket**, dans les propriétés : `219k jetons · 2,50 $`. Répond à « combien m'a coûté ce
  travail ».
- **Par nœud de l'arbre**, sur chaque onglet, à la place de la durée. Répond à « où part
  l'argent » — et l'on voit que le répondeur appelé quatre fois pèse 53k à lui seul.

Sous le terminal, le nœud regardé face au total.

## La donnée existe
Le message `result` du SDK porte `total_cost_usd` et l'usage. Une tâche de sous-agent rapporte
ses propres jetons : vérifié en séance, un agent de test a rapporté `subagent_tokens: 29225`.

Rien à instrumenter, juste à agréger et à afficher.

## Ce que ça ouvre
Un garde-fou de dépense par ticket, et un choix de modèle par agent — `AgentDefinition` accepte
`model` et `effort`. Un répondeur qui lit un mandat n'a pas besoin du même modèle qu'un agent
qui écrit du code.
