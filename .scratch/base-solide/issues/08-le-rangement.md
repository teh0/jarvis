# 08: Le rangement — fichiers géants, noms uniques, dossiers, français hors du code

**What to build:** le code se lit et se retrouve. Les fichiers géants (la conversation à ~2 250 lignes, le tableau de bord de mission, les réglages…) sont découpés en morceaux lisibles ; chaque composant porte un nom unique ; les dossiers suivent l'écran actuel (cadre, conversation, mission, kit…), « bureau » disparaît et le style d'un composant vit à côté de lui. Plus aucun français dans le code de `apps/atelier` ni des scripts : noms de style, identifiants, fichiers, commentaires, titres de tests, clés de traduction. Les textes d'écran du processus principal, de shared et de mcp vont dans `fr.json` ; les textes envoyés à l'IA passent en anglais. Exception : les noms de tables et de colonnes des anciennes migrations restent tels quels.

**Blocked by:** 05.

**Status:** done

- [x] Les captures comparées passent à 0 pixel changé (hors bruit connu : durée de la mission d'exemple, et le hash du commit à côté de la version dans les réglages, qui suit le redémarrage).
- [x] Les compteurs « fichiers de plus de 400 lignes », « identifiants en français » et « textes hors t() » tombent à 0 (hors exceptions listées) et sont abaissés.
- [x] Une base existante du Jarvis d'essai s'ouvre sans erreur après le passage (les migrations sont intactes).
- [x] Si le ticket ne tient pas dans une fenêtre, l'agent s'arrête sur un état vert et note ce qui reste.

## Fait (2026-10-27)

- **Reste du 05** : variante « riche » de Row (titre + détail, 56 px, `--row-rich` suit la densité) posée sur les lignes de l'accueil et l'attente de l'aperçu ; `PageHeader size="shell"` remplace MainHeader ; Tile / Panel de l'accueil sur Card ; la Card de QuestionCard devient `QuestionFrame`. Le détail de ce qui reste à part est dans le ticket 05.
- **Fichiers géants découpés** : ChatThread (2 169 → 301 + 11 modules dans `conversation/`), MissionDashboard (913 → 56 + `mission/`), Settings (une section par fichier dans `settings/`), SetupWizard (`setup/`), Shell (`shell/`), QuestionCard (`question/`), rich (`content/`), ProjectOverview (`project/`). Plus aucun fichier de plus de 400 lignes. Noms de composants uniques (Banner, MissionRow, TicketSheet, Prose, Terminal, Settings, Chat, Palette, Row…).
- **Dossiers** : `components/{content,conversation,mission,project,question,settings,setup,shell,ui}` ; `bureau/` et `design/` disparus ; à la racine du renderer seulement `App.tsx`, `main.tsx` et les feuilles globales. `salon` devient `channel` dans le code (un lieu gardé « salon » s'ouvre encore).
- **Style** : les classes `bureau-*` et les animations en français ont des noms anglais ; les règles propres à un composant vivent dans une feuille à côté de lui (huit) ; les règles partagées et celles des `@layer` restent dans index.css.
- **Français hors du code** : identifiants, commentaires, titres de tests et clés de traduction en anglais partout (renderer, main, shared, preload, mcp, scripts) ; textes d'écran de main et shared dans fr.json ; textes envoyés à l'IA (draft, trail, descriptions MCP, commits de mémoire) en anglais ; 370 clés inutilisées retirées.
- **Gardien** : fichiers > 400 lignes 8 → 0, identifiants français 266 → 38, textes hors t() 6 → 0, phrases françaises hors catalogue 60 → 0, verrouillés.

## Exceptions gardées

- `main/db.ts` (35) : les noms de tables et colonnes des anciennes migrations.
- Données d'exemple affichées : `jauge-ia`, `feat/carte-survol` ; l'identifiant attendu d'un titre français dans `chatExport.test.ts`.
- Noms gardés en mémoire : la clé `jarvis.bureau.muted` (son coupé) et la partition `persist:apercu-*` du navigateur (connexions).
- Formats que le code lit ou écrit : `Réponse :` des transcripts, `### Tâche n :` des plans, les chapitres de la fondation, les titres de MISSION.md, le bouton « Valider et ouvrir la PR » cité au MCP.
- Le préfixe de clés `desktop.*` (ancien `bureau.*`) reste à trier avec le prochain ménage des clés.
