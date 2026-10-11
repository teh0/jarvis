# Reprendre la migration en anglais

Branche : `refactor/english` (partie de `feat/fiche-superpowers`, à fusionner dans main à la fin
avec le reste). Tout est committé et poussé. Sauvegarde de la vraie base d'avant la migration :
`~/Library/Application Support/ignobles-atelier/atelier.avant-anglais.db`.

## Fait

1. **Lot 1, la base** : tables, colonnes, valeurs stockées en anglais par une dernière étape de
   migration (`english names for tables, columns and values`, dans `src/main/db.ts`) ; testée sur
   la vraie base de Theo.
2. **Lot 2, les noms** : 2 728 identifiants renommés par le service de langage TypeScript, à partir
   des plans `.scratch/anglais/plans/G1..G8.json` (fusion : `tout.json`).
3. **Lot 3, fichier par fichier** : commentaires, noms de tests, props de composants.

Chaque lot : typecheck propre, 273 tests verts, atelier vérifié à l'écran.

## Reste (lot 4), dans cet ordre

Le détail de ce que chaque groupe a repéré est dans `.scratch/anglais/notes-fusion.md`.

1. **Valeurs internes** encore françaises : états de colonne (`a_faire`, `en_cours`, `t_attend`,
   `a_verifier` → `todo`, `inProgress`, `waitingOnYou`, `toReview`), états de démo d'un ticket,
   `EventKind` du fil, `NomEtat`/`StateName` (`en_attente`, `actif`…), tons et formes, rôles,
   côtés (`gauche`/`droite`), clés de vues (`'vue:…'`, `'simulateur'`, `'navigateur'`), valeurs de
   `localStorage`. ATTENTION aux valeurs STOCKÉES (en base : `demo.feedback` `envoye`/`repris`,
   `document.type` `autre`, `survey_server.secret` ; en `localStorage`) : migration ou lecture des
   deux.
2. **Canaux IPC** (`'ficheProjet:lire'` → `'projectSheet:read'`…) : `src/main/index.ts` et
   `src/preload/index.ts` ensemble.
3. **Outils MCP** (`demander` → `ask`, `fiche_projet_*` → `project_sheet_*`, `demo_etape` →
   `demo_step`, `livraison_*` → `release_*`…), leurs paramètres, le drapeau `--dossier` →
   `--folder` ; les méthodes (`methodes/*.md`), skills et fiches de workflow qui les citent ;
   `src/shared/fil.ts` et `lisible.ts` lisent les transcriptions : reconnaître ANCIENS et nouveaux
   noms (les vieilles transcriptions gardent les anciens).
4. **Noms de fichiers** (`git mv` + imports) et dossiers `methodes/` → `methods/`, `fiches/` →
   `workflows/` (vérifier le plugin et `pluginDir()`).
Faits depuis : valeurs internes, canaux IPC, valeurs stockées (migration + lecture des anciennes
valeurs du navigateur), outils MCP (le fil lit les deux noms), fichiers, dossiers `methods/`,
`workflows/` (clés YAML en anglais), skill `simulator`.

5. FAIT : **l'i18n** (697 textes dans `apps/atelier/src/shared/i18n/fr.json`, format i18next, `t(clé, vars)`). Ancien libellé : : sortir les textes de l'écran dans `fr.json`, appelés par clé.

## Outils

- `.scratch/anglais/outils/renommer2.cjs <plan.json>` : renomme des déclarations (repère sur le code
  d'origine, suit les positions).
- `.scratch/anglais/outils/corriger-lignes.py '<json ancien→nouveau>'` : remplace des valeurs
  seulement sur les lignes que le typecheck signale.
- Relancer l'atelier détaché : `pkill -f electron-vite/bin/electron-vite; pkill -f
  electron/dist/Electron.app`, VÉRIFIER avec `ps` qu'il n'en reste aucun (sinon l'écran montre
  l'ancien code), puis osascript `do shell script "… nohup pnpm dev &"` et tuer l'osascript.

## Après la migration

L'onboarding d'un projet (setup skills, MCP, fiches, sous-projets) ; puis reprendre la livraison
(`.scratch/livraison-tickets/`, ticket 05 construit, essai réel à faire ; tickets 06 à 12).
