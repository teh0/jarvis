# 02: Une détection des sous-projets juste

**What to build:** La détection sans IA tient sur les dépôts du studio : les librairies JavaScript sont reconnues comme librairies, le catalogue connaît Expo, Nuxt, Laravel, Python (et leur ordre de test), le bruit (`vendor/`, `labs/`, `erd/`) n'est pas pris pour une app, un dossier peut porter plusieurs stacks, l'outillage est montré décoché d'office. Chaque verdict nomme toujours son fichier.

**Blocked by:** None (can start immediately).

**Status:** todo

**Décisions :** [La détection sur les vrais dépôts](../../onboarding/issues/02-la-detection-sur-les-vrais-depots.md).

- [ ] Les cas listés dans `docs/recherche/detection-sous-projets.md` (branche `research/detection-sous-projets`) sont couverts par des tests sur des arborescences de test.
- [ ] Basta reste juste à 100 %.
- [ ] Firebase et Supabase dans un même dossier sortent tous les deux.
