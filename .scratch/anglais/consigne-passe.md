# Consigne : la passe fichier par fichier

Le code de l'atelier (`apps/atelier/`) passe du français à l'anglais. La base de données et
2 700 identifiants sont déjà renommés. Ta passe finit TES fichiers : tu les relis EN ENTIER et tu
les modifies toi-même. D'autres agents font la même chose en parallèle sur d'autres fichiers : ne
touche à AUCUN fichier hors de ta liste.

## À lire d'abord

`.scratch/anglais/dictionnaire.md` — une traduction par mot du domaine, obligatoire partout.

## Ce que tu fais, dans tes fichiers seulement

1. **Les commentaires en anglais** : tous (`//`, `/* */`, JSDoc). Traduis le SENS, pas les mots :
   un anglais naturel de développeur, aussi dense et aussi court que l'original, le même ton
   (ces commentaires disent POURQUOI ; garde le pourquoi). Garde les références (`décision 015`
   → `decision 015`, chemins, noms de fichiers). Ne rajoute pas de commentaires.
2. **Les noms de tests en anglais** : les chaînes de `describe(...)` et `it(...)`.
3. **Les identifiants encore français** que tu trouves (variables, fonctions, types, propriétés,
   props de composants, clés d'objets internes) : renomme-les en anglais, dans tes fichiers, avec
   TOUTES leurs utilisations dans tes fichiers.
   - **Props d'un composant** utilisé seulement dans tes fichiers : renomme le prop partout (type
     des props, déstructuration, et chaque `<Composant prop=...>`). Garde la forme courte
     `{ open }` plutôt que `{ ouvert: open }`.
   - **Props ou noms utilisés AUSSI hors de tes fichiers** : ne les renomme PAS ; liste-les dans
     ton compte rendu (fichier, nom, nom proposé). Ils seront faits ensuite, d'un coup.
   - Déstructurations laissées par l'outil sous la forme `{ editors: editors }` : replie en
     `{ editors }`.

## Ce que tu ne changes PAS

- Les textes affichés à l'écran (libellés, messages, `title=`, `aria-label=`, placeholders, textes
  envoyés à l'utilisateur ou aux agents) : ils restent en français.
- Les valeurs de chaînes qui sont des données ou des clés (`'a_faire'`, `'en_cours'`, `'vue:…'`,
  clés `localStorage`, canaux IPC `'ficheProjet:lire'`, noms d'outils MCP et de leurs paramètres,
  clés lues dans les fiches de workflow YAML). Une autre passe s'en occupe.
- Le SQL et les étapes historiques de migration de `src/main/db.ts` (leurs noms et leur SQL
  restent tels quels ; leurs commentaires peuvent passer en anglais).
- Les noms de fichiers.

## Vérifier avant de rendre

- `cd apps/atelier && pnpm -s typecheck` : aucune erreur dans TES fichiers (des erreurs dans les
  fichiers des autres agents peuvent apparaître pendant qu'ils travaillent : ignore-les).
- `npx vitest run <tes fichiers de test>` : vert.
- Ne committe pas.

## Compte rendu, 10 lignes au plus

Ce que tu as fait (nombre de fichiers), les identifiants encore français que tu as renommés, et la
liste des noms partagés que tu n'as pas pu renommer (fichier : nom → nom proposé).
