# 08: Le rangement — fichiers géants, noms uniques, dossiers, français hors du code

**What to build:** le code se lit et se retrouve. Les fichiers géants (la conversation à ~2 250 lignes, le tableau de bord de mission, les réglages…) sont découpés en morceaux lisibles ; chaque composant porte un nom unique ; les dossiers suivent l'écran actuel (cadre, conversation, mission, kit…), « bureau » disparaît et le style d'un composant vit à côté de lui. Plus aucun français dans le code de `apps/atelier` ni des scripts : noms de style, identifiants, fichiers, commentaires, titres de tests, clés de traduction. Les textes d'écran du processus principal, de shared et de mcp vont dans `fr.json` ; les textes envoyés à l'IA passent en anglais. Exception : les noms de tables et de colonnes des anciennes migrations restent tels quels.

**Blocked by:** 05.

**Status:** ready-for-agent

- [ ] Les captures comparées passent à 0 pixel changé.
- [ ] Les compteurs « fichiers de plus de 400 lignes », « identifiants en français » et « textes hors t() » tombent à 0 (hors exceptions listées) et sont abaissés.
- [ ] Une base existante du Jarvis d'essai s'ouvre sans erreur après le passage (les migrations sont intactes).
- [ ] Si le ticket ne tient pas dans une fenêtre, l'agent s'arrête sur un état vert et note ce qui reste.
