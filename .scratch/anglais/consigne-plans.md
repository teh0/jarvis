# Consigne : proposer le plan de renommage d'un groupe de fichiers

Tu fais partie d'une migration du code de l'atelier (`apps/atelier/`, Electron + React + TypeScript)
du français vers l'anglais. **Tu ne modifies AUCUN fichier source.** Tu lis tes fichiers en entier
et tu écris UN fichier JSON : le plan de renommage de tous les identifiants français DÉCLARÉS dans
tes fichiers. Un outil (le service de langage TypeScript) l'appliquera ensuite et mettra à jour
toutes les utilisations, y compris dans les autres fichiers.

## À lire d'abord

- `.scratch/anglais/dictionnaire.md` : la traduction de chaque mot du domaine. Elle est
  OBLIGATOIRE : même concept, même mot anglais, partout (`fiche projet` → `projectSheet`,
  `livraison` → `release`, `démo` → `demo`, `tentative` → `attempt`, `étape` de démo → `demoStep`,
  `étape` du workflow → `stage`, `mise au propre` → `cleanup`, `t'attend` → `waitingOnYou`…).
- La base de données est DÉJÀ en anglais (colonnes snake_case : `pr_state`, `release_process`,
  `value_before`…). Les champs des types de lignes de base sont déjà renommés : n'y touche pas.

## Ce que tu renommes

Tout identifiant français **déclaré dans tes fichiers** : fonctions, variables, constantes,
paramètres, types, interfaces, propriétés de types et d'objets, membres déstructurés, composants
React. Les exportés comme les locaux. Un nom déjà anglais ne bouge pas.

## Comment choisir un nom

- De l'anglais idiomatique de code, pas du mot-à-mot : `ecrireFicheProjet` → `writeProjectSheet`,
  `etapesDe` → `demoStepsOf`, `lireDemo` → `readDemo`, `aMettreEnFile` → `shouldQueue`,
  `consigneDemo` → `demoRole`, `kickoffDemo` → `demoKickoff`, `prochaine` → `nextDemo`.
- Garde le style : camelCase pour fonctions et variables, PascalCase pour types et composants,
  SCREAMING_CASE pour les constantes qui l'ont déjà (`CHAMPS_FICHE` → `SHEET_FIELDS`).
- Les noms d'une lettre ou génériques (`d`, `t`, `e`, `i`, `id`) ne bougent pas.
- Pas de collision : un nom anglais ne doit pas entrer en conflit avec un autre nom visible au
  même endroit (un import, une variable du même bloc). En cas de doute, sois plus précis.
- Les valeurs de chaînes (`'a_faire'`, `'en_cours'`…) ne sont PAS des identifiants : ne les mets
  pas dans le plan (elles seront traitées à part). Les clés d'objets dont le type est une union de
  chaînes non plus.

## Ce que tu ne renommes PAS

- Ce qui vient de l'extérieur et doit garder sa forme : clés lues dans un fichier YAML/JSON externe
  (les fiches de workflow `fiches/*.md` et leur front matter, `package.json`, `.mcp.json`…), clés
  de `localStorage`, noms des canaux IPC (`'ficheProjet:lire'`), noms des outils MCP et de leurs
  paramètres, classes CSS, props des composants de `components/ui/` (shadcn).
- Les textes affichés à l'écran : ils restent en français.
- Les commentaires : une autre passe les traduira.
- `src/mcp/server.mjs` n'est pas TypeScript : s'il est dans ton groupe, ton plan le concerne
  quand même, l'outil le traitera à la main.

## Le format du fichier JSON

Un tableau. Une entrée par déclaration :

```json
[
  { "file": "src/main/demo.ts", "name": "ecrireFicheProjet", "to": "writeProjectSheet", "near": "export function ecrireFicheProjet(" },
  { "file": "src/main/demo.ts", "name": "avant", "to": "previous", "near": "  const avant = ficheProjet(projet)" }
]
```

- `file` : chemin relatif à `apps/atelier/`.
- `name` : le nom actuel, exactement. `to` : le nouveau nom.
- `near` : un extrait EXACT et UNIQUE dans le fichier, copié de la ligne qui déclare (ou de juste
  avant), tel que la déclaration voulue soit la PREMIÈRE de ce nom à partir du début de l'extrait.
  Indispensable quand un même nom est déclaré plusieurs fois dans le fichier (une variable `avant`
  dans deux fonctions : deux entrées, deux `near`). Pour une propriété de type, `near` peut être la
  ligne `export type X = {`. Pour un paramètre, la ligne de la signature.
- Ordre libre. Un nom déclaré N fois → N entrées.

Vérifie ton JSON (il doit se parser), puis termine par un compte rendu de 5 lignes au plus : le
nombre d'entrées, et les choix de noms qui méritent un regard (ambiguïtés, mots hors dictionnaire
que tu as dû traduire — liste-les « mot français → anglais » pour que la traduction soit la même
dans les autres groupes).
