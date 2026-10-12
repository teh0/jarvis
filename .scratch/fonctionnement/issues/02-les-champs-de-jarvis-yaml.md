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

Fait à garder en tête (« Le skill plan ») : la version des outils du projet (Flutter, Node…) est
une candidate. Sur Basta, le Flutter du Mac, plus récent que celui du projet, a réécrit
`pubspec.lock` au premier `flutter test` et relevé le Dart minimum de 3.9.2 à 3.10 : une PR qui
l'emporterait casserait l'installation chez les autres et dans Codemagic. Si la fondation dit la
version et que Jarvis lance les sessions avec, plus aucun skill ne tombe dessus.

Fait à garder en tête (« Déduit ou écrit », décision 018) : la liste des briques écrites pour
Jarvis est arrêtée (nom, sous-projets avec chemin et rôle, commandes, version des outils, MCP cités,
liens Figma, parcours par type facultatif) ; **pas de champ « stack »**. « Où je vois le résultat »
remplace la stack pour choisir mobile ou web dans Figma.
