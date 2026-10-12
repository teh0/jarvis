# Les champs de jarvis.yaml

Type: grilling
Status: resolved
Assignee: Theo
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

## Answer

Theo, 2026-10-12 : recommandations adoptées, **à l'essai** (« de toute façon il faut tester une
première version »). Inventaire du code fait en séance : Jarvis n'exécute aujourd'hui que le
dossier (worktree), les liens Figma, `.mcp.json` et le choix du workflow ; tout le reste de la
fiche n'est que du texte collé dans la consigne.

- **`jarvis.yaml`** : `name`, `parts` (un par sous-projet), `figma` (nom et lien). Chaque part :
  `path`, `role` (une phrase, affichée et donnée à l'IA), `see` (`simulator` | `browser` |
  `terminal` | `none`, quel onglet ouvrir), `url` (pour `browser` : où aller, quand c'est prêt),
  `needs` (les parts à lancer avant), et trois commandes **facultatives** que **Jarvis exécute
  lui-même** : `install` (à la création du worktree), `run` (pour la démo, Jarvis tient le port et
  la file), `verify` (avant « Accepté » et avant la PR, une preuve qui ne dépend pas de l'IA).
  Un sous-projet écarté n'y figure pas (pas de `kept`).
- **Pas dans `jarvis.yaml`** : la version des outils (elle vit dans le fichier de l'écosystème,
  `.nvmrc`, `codemagic.yaml`… ; un champ le jour où Jarvis gérera les versions) ; le parcours par
  type (un seul parcours depuis « Le skill plan ») ; les MCP (`.mcp.json` seule source, le fichier
  de Codex le jour où on le branche) ; le compte Figma de chaque lien (propre à la machine, reste
  dans la base de Jarvis).
- **Le cas Basta** : le Flutter du Mac est celui de la CI (3.44.0) ; le vrai souci était
  `pubspec.lock` réécrit en douce. Il devient un garde-fou : ne jamais committer un lockfile
  réécrit sans que le ticket le demande.
- **Les textes**, à plat dans `.jarvis/` : `product.md`, `architecture.md`, `guardrails.md`
  (toujours lu), `sign-in.md`, `release.md`. « Lancer » et « Vérifier » deviennent des commandes,
  « Voir » le champ `see` ; ce qui restait de leur texte va dans `architecture.md`. Qui lit quoi :
  « Le socle commun des sessions ».
- **Laissé pour quand ça arrive** : une app de bureau ou une extension (`see: none` pour l'instant ;
  une valeur de plus à `see`, pas un autre format).

Exemple (Basta) :

```yaml
name: Basta
parts:
  - path: backend
    role: L'API et la base
    see: terminal
    run: npm run dev
  - path: app
    role: L'app mobile des clients
    see: simulator
    needs: [backend]
    install: flutter pub get
    run: flutter run
    verify: flutter test
  - path: bo
    role: Le back-office
    see: browser
    url: http://localhost:3000
    install: npm ci
    run: npm run dev
    verify: npm run lint && npm test
figma:
  - name: App
    url: https://figma.com/design/…
```
