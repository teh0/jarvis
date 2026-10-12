# Les champs de jarvis.yaml

Type: grilling
Status: open
Blocked by: 01

## Question

Quels champs exacts dans `jarvis.yaml`, sachant qu'un champ fixe n'existe que pour ce que Jarvis
exécute lui-même (décision 014) ? Pour chacun : son nom (en anglais), sa forme, et le code de Jarvis
qui le lit. Et la liste exacte des fichiers de texte à côté (lesquels, ce que chacun contient, ce
qui est toujours lu).

Fait à garder en tête (« Ce que les moteurs lisent seuls ») : Codex ne lit pas `.mcp.json` mais
`.codex/config.toml` ; `jarvis.yaml` pourrait décrire les serveurs une fois et Jarvis écrire les
deux fichiers.

Fait à garder en tête (« Le catalogue des skills et agents de Jarvis ») : les chemins par type de
ticket (feature, bug…) sont réglables par projet, dans ses paramètres : un champ de `jarvis.yaml`,
le défaut de Jarvis sinon.
