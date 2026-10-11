# Consigne : sortir les textes de l'écran (i18n)

L'atelier (`apps/atelier/`, Electron + React + TypeScript) a son code en anglais et son
interface en français. Tu sors les textes de l'écran de TES fichiers dans un catalogue, appelés
par clé. Ce que voit l'utilisateur ne change PAS d'un caractère. D'autres agents font pareil en
parallèle sur d'autres fichiers : ne touche à AUCUN fichier hors de ta liste, sauf ton catalogue.

## L'outil, déjà en place

- `src/shared/i18n/index.ts` : `t(key, vars?)`. Importe-le en chemin relatif comme les autres
  imports de `shared` du fichier (`'../../shared/i18n'`, ou `'../shared/i18n/index.js'` côté main
  si le fichier importe en `.js`).
- TON catalogue : `src/shared/i18n/parts/gN.json` (N = ton numéro de lot). Toi seul l'écris.
- Les clés sont typées : une clé absente du catalogue ne compile pas.

## Le catalogue

- Rangé par **espace de noms = le fichier**, en lowerCamelCase : `TicketCapture.tsx` →
  `ticketCapture`, `shared/pr.ts` → `pr`, `main/index.ts` → `main`. Un niveau de plus si ça aide
  à lire (`ticketCapture.menu.split`), pas plus de trois.
- Clés en anglais, courtes, qui disent le sens : `newTicket`, `noWorktree`, `confirmDelete`.
- Le format est celui d'i18next (pour pouvoir y passer sans toucher au catalogue).
- Variables NOMMÉES : `{{name}}` dans le texte, `t('tickets.opened', { name })`. Jamais
  `{{value0}}` : le traducteur doit comprendre ce qui va dans le trou.
- Pluriel : deux clés sœurs `"count_one": "{{count}} ticket"`, `"count_other": "{{count}} tickets"`,
  appelées `t('tickets.count', { count: n })` (sans suffixe). Le français met « 0 » au singulier, c'est géré. Remplace les
  `n > 1 ? 's' : ''` par ça quand c'est simple ; sinon garde la logique en place.
- Un texte répété dans tes fichiers : une seule clé.
- JSON valide, indentation 2 espaces, caractères tels quels (« », ’, …, ⌘ — pas d'échappement).

## Ce qui est un texte de l'écran (à sortir)

- Le JSX visible, `title=`, `aria-label=`, `placeholder=`, libellés de menus et de boutons,
  messages d'erreur ou de refus AFFICHÉS, toasts, notifications, titres de dialogues, textes
  d'aide, noms de colonnes et d'états affichés.
- Côté `src/main` et `src/shared` : SEULEMENT ce qui finit à l'écran (raisons d'échec renvoyées
  à l'écran par IPC, notifications système, titres et boutons de dialogues natifs, libellés).

## Ce qui reste dans le code, tel quel

- Tout ce qui est envoyé aux AGENTS : rôles, consignes, prompts système, kickoffs, messages des
  outils MCP (`src/mcp/server.mjs` : n'y touche pas), méthodes.
- Le texte écrit sur GitHub (titres et corps de PR, commits) et dans les fichiers du dépôt.
- Les journaux (`console.log`), les noms de migrations, les valeurs stockées, les clés, les
  identifiants, les regex qui lisent du français produit ailleurs.
- Les commentaires.
- Les tests : ils comparent souvent du texte français, et `t` rend le même texte. Ils doivent
  rester verts SANS les modifier ; ne change un test que si c'est inévitable, et dis-le.

En cas de doute (un texte peut aller à l'écran ET à un agent), laisse-le en place et note-le.

## Les pièges

- Un texte construit en morceaux (`'Le ticket ' + n + ' est prêt'`, ou du JSX avec des balises
  au milieu) : une clé avec variables si le morceau du milieu est une simple valeur ; si c'est
  un composant (`<b>`, `<Kbd>`), découpe en clés autour, ne cherche pas à rendre du HTML.
- Une constante de module (`const LABELS = { … }`) : `t()` marche au chargement (le catalogue est
  statique), tu peux l'appeler là.
- Les textes typés comme littéraux (`as const`, types union de libellés) : élargis en `string` si
  besoin, sans casser l'usage.

## Vérifier avant de rendre

- `cd apps/atelier && pnpm -s typecheck` : aucune erreur dans TES fichiers (ignore celles des
  autres, qui travaillent en même temps).
- `npx vitest run` sur les tests de tes fichiers : verts.
- Relis tes fichiers : plus aucun texte français affiché qui traîne (hors ce qui reste, ci-dessus).
- Ne committe pas.

## Compte rendu, 8 lignes au plus

Nombre de clés, fichiers faits, ce que tu as laissé en place par doute (fichier : texte), tout
test modifié.
