# La détection des sous-projets tient-elle sur nos vrais dépôts ?

Type: research
Status: resolved
Blocked by:

## Question

Lancer la détection actuelle (`scopes()` de `apps/atelier/src/main/projects.ts`) sur les dépôts réels
du studio — Basta, pol (le monorepo `pol/pol`), appwin-v2, et les autres trouvés sous
`~/Sites/les-ignobles/clients/` — sans rien modifier. Pour chacun : ce qu'elle trouve, ce qu'elle
rate ou trouve à tort (stacks absentes du catalogue : Expo, React Native, Laravel, Python… ;
sous-projets trop profonds ; librairies prises pour des apps), et ce qu'il faudrait pour que
l'étape 2 du tunnel arrive juste. Lecture seule ; ne jamais toucher `~/orca/`.

## Answer

Recherche : branche `research/detection-sous-projets`, fichier `docs/recherche/detection-sous-projets.md`.

En partie. Sur 19 dépôts : 7 justes, 5 à moitié, 7 où l'écran serait faux. Ce qui est au catalogue
sort bien (Basta juste à 100 %). Les manques, à corriger dans les tickets de l'étape 1 et 2 :

1. **Basta, pol, fitness-camp, lp absents de « Ajouter un projet »** : la recherche des dépôts ne
   descend que de 3 niveaux sous `~/Sites`, ils sont à 4. Un dépôt rangé dans un autre
   (`artisans-et-vous/craftsman-app`) est pris pour un sous-projet.
2. **Aucune librairie JavaScript reconnue** : les `packages/*` d'appwin-v2, d'echo, les SDK passent
   pour des apps.
3. **Stacks hors catalogue** devenues « TypeScript » ou disparues : Expo, Nuxt, Laravel, Python,
   Adonis, Express, SDK Kotlin et Swift, Terraform, K8s.
4. **Du bruit pris pour des sous-projets** : `vendor/swagger-ui` (pol-api), `erd/`, `labs/…`.
5. **Une seule stack par dossier** : Firebase masqué par Supabase dans `craftman-backend`.

Recommandations classées dans le document : une règle simple pour les librairies, les entrées de
catalogue et leur ordre de test, les dossiers d'outillage montrés décochés par défaut.
