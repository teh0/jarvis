# La détection des sous-projets sur nos vrais dépôts

Question (ticket `.scratch/onboarding/issues/02`) : `scopes()` et `detect()`
(`apps/atelier/src/main/projects.ts`, catalogue `apps/atelier/src/shared/stacks.ts`) trouvent-ils
les bons sous-projets sur les dépôts du studio ?

Méthode : la logique a été recopiée telle quelle dans un script node, lancée sur chaque dépôt git
de `~/Sites/les-ignobles/clients/` (plus `internal/appwin-v2` et `internal/appwin-infra`), puis
comparée à ce qu'il y a vraiment dans les dossiers. Rien n'a été modifié dans les dépôts.

## La réponse courte

Sur les cinq stacks du catalogue (Flutter, Next.js, NestJS, Supabase, Firebase), la détection
est juste : Basta, les apps Flutter, les back-offices Next et les backends Firebase/Supabase
sortent bien. Elle ne tient pas sur le reste :

- **la moitié des dépôts clients n'apparaît même pas** dans la liste « ajouter un projet » ;
- tout ce qui n'est pas dans le catalogue tombe en « TypeScript » (sans skill) ou disparaît
  (Expo, Nuxt, Laravel, Python, Adonis, Express, Kotlin, Swift, Terraform) ;
- **aucune librairie JavaScript n'est reconnue comme librairie** : les `packages/*` d'un
  monorepo arrivent comme des apps ;
- des dossiers d'outillage (`erd/`, `labs/`, `vendor/`) arrivent comme des sous-projets.

Bilan sur 19 dépôts : 7 justes, 5 à moitié justes, 7 où l'écran serait faux (dont echo et appwin-v2, justes sur leurs apps mais faux sur le reste).

## Avant même la détection : les dépôts qu'on ne voit pas

`candidates()` cherche les dépôts sous `~/Sites` sur 3 niveaux (`findRepos(root, 3)`). Or nos
dépôts clients sont rangés `~/Sites/les-ignobles/clients/<client>/<dépôt>`, soit 4 niveaux.
Lancé pour de vrai, `findRepos` ne remonte que `clients/echo` et `clients/artisans-et-vous` côté
clients. **Basta, pol, fitness-camp et lp sont invisibles** dans l'écran d'ajout, sauf si le
réglage `roots` a été changé à la main.

Deuxième trou : `artisans-et-vous` est un dépôt git qui contient un autre dépôt git
(`craftsman-app`, remote `Les-Ignobles/craftsman-app`). `findRepos` s'arrête au premier `.git`,
donc `craftsman-app` n'est jamais proposé seul ; et `scopes()` le range comme sous-projet
d'`artisans-et-vous`, alors que ses tickets vivent dans un autre dépôt GitHub.

`mon-petit-placement/flouze` n'est pas un dépôt git : hors sujet.

## Dépôt par dépôt

Légende : ✅ juste · ⚠️ à moitié · ❌ faux ou raté.

### basta/basta (monorepo)

| Chemin | Détecté | Preuve | Librairie | Réalité | |
|---|---|---|---|---|---|
| `app/` | Flutter | pubspec.yaml | non | App Flutter (`lib/main.dart`) | ✅ |
| `backend/firebase/` | Firebase | firebase.json | non | Cloud Functions | ✅ |
| `backend/supabase/` | Supabase | functions/ (Edge Functions) | non | Supabase sans `config.toml` | ✅ |
| `bo/` | Next.js | next dans package.json | non | Back-office Next | ✅ |

Juste. Seule nuance : `backend/` a son propre `CLAUDE.md`, ses `docs/` et `specs/` ; pour
l'équipe c'est « le backend », un seul sous-projet à deux stacks. La détection en fait deux.

### basta-app, basta-bo, basta-backend (anciens dépôts séparés)

| Dépôt | Détecté | Réalité | |
|---|---|---|---|
| basta-app | `.` Flutter (pubspec.yaml), app | Flutter ; le `firebase.json` à côté est bien ignoré | ✅ |
| basta-bo | `.` Next.js | Next | ✅ |
| basta-backend | `firebase/` Firebase, `supabase/` Supabase | idem | ✅ |

### pol/pol (monorepo)

| Chemin | Détecté | Preuve | Librairie | Réalité | |
|---|---|---|---|---|---|
| `apps/backoffice/` | Next.js | next | non | Next | ✅ |
| `apps/docs/` | Next.js | next | non | Next | ✅ |
| `apps/links/` | Next.js | next | non | Next | ✅ |
| `apps/mobile/` | Flutter | pubspec.yaml | non | App Flutter | ✅ |
| `services/` | NestJS | @nestjs/core | non | Monorepo Nest : 9 microservices (`nest-cli.json` → analytics, auth, citizen, gateway, geo, ingestion, political, assistant, notifications) + `libs/shared` | ⚠️ un seul sous-projet pour 9 services |
| `labs/pretty-titles/` | TypeScript | package.json | non | Labo jetable (scripts `gold`/`eval`, aucune dépendance) | ❌ outil pris pour une app |
| `infra/k8s/` | — | — | — | Manifestes Kubernetes | ❌ raté |

### pol : les autres dépôts

| Dépôt | Détecté | Réalité | |
|---|---|---|---|
| pol-app | `.` Flutter | Flutter | ✅ |
| pol-api | `vendor/swagger-api/swagger-ui/` TypeScript | **Laravel** (`composer.json`, `artisan`) ; le seul « sous-projet » trouvé est une dépendance PHP dans `vendor/` | ❌ |
| pol-ia | rien | **Python** (`requirements.txt`, `main.py`, Dockerfile) | ❌ |
| pol-internal | `.` TypeScript | **Nuxt** (`nuxt.config.ts`) | ❌ stack fausse, pas de skill |
| pol-api-circum | `.` TypeScript | Serveur **Express** en TS | ⚠️ |

### internal/appwin-v2 (monorepo pnpm + turbo)

| Chemin | Détecté | Librairie | Réalité | |
|---|---|---|---|---|
| `apps/account, admin, dashboard, discover, web, wiki` | Next.js | non | Next | ✅ |
| `apps/analytics, api, billing, notifications, realtime, revenue` | NestJS | non | Nest | ✅ |
| `apps/mail-inbound/`, `apps/mcp/` | TypeScript | non | Services Node (le second est un serveur MCP) | ⚠️ stack vague |
| `packages/contracts, i18n, product-analytics, push-transport, realtime, redis, seo, ui` | TypeScript | **non** | Librairies internes (`main`/`exports`, pas de `dev`/`start`) | ❌ prises pour des apps |
| `packages/service-kit/` | NestJS | **non** | Librairie partagée Nest | ❌ prise pour une app |
| `sdk/appwin-flutter/*` (6) | Flutter | oui | Packages Flutter | ✅ |
| `sdk/appwin-react-native/` | TypeScript | non | SDK **React Native** (librairie publiée) | ❌ |
| `sdk/appwin-web/` | TypeScript | non | SDK web (librairie publiée) | ❌ |
| `sdk/examples/showcase-flutter/` | Flutter | non | App d'exemple | ⚠️ exemple, pas produit |
| `sdk/examples/showcase-react-native/` | TypeScript | non | App **React Native** d'exemple | ❌ |
| `sdk/appwin-android/` (+7 modules) | — | — | SDK **Kotlin/Gradle** | ❌ raté |
| `sdk/appwin-ios/` | — | — | SDK **Swift** (`Package.swift`, podspecs) | ❌ raté |
| `sdk/examples/sandbox-*, showcase-android, showcase-ios` | — | — | Exemples Android / iOS (Xcode) / web statique | ❌ ratés |

33 sous-projets affichés, dont 9 librairies présentées comme des apps ; 2 SDK natifs et 5
exemples absents. C'est le dépôt où l'écran « ce qu'on a trouvé » serait le plus faux.

### internal/appwin-infra

| Détecté | Réalité | |
|---|---|---|
| rien | Infra : `terraform/`, `k8s/`, `scripts/` | ❌ raté |

### echo (monorepo pnpm + turbo)

| Chemin | Détecté | Librairie | Réalité | |
|---|---|---|---|---|
| `apps/backend/firebase/` | Firebase | non | Functions Express | ✅ |
| `apps/backend/supabase/` | Supabase (functions/) | non | Supabase | ✅ |
| `apps/backoffice/` | Next.js | non | Next | ✅ |
| `apps/mobile/` | TypeScript | non | **Expo / React Native** (`app.json`, `expo` en dépendance) | ❌ stack fausse, pas de skill |
| `erd/` | TypeScript | non | Page HTML Mermaid pour dessiner le schéma | ❌ outil pris pour une app |
| `packages/business/` | TypeScript | **non** | Librairie métier partagée | ❌ prise pour une app |

### artisans-et-vous

| Chemin | Détecté | Réalité | |
|---|---|---|---|
| `craftman-backend/` | Supabase (supabase/config.toml) | Supabase **et** Firebase (`firebase.json` + `functions/`) | ⚠️ Firebase masqué : `detect()` s'arrête à la première stack |
| `craftsman-app/` | Flutter | Flutter, mais c'est **un autre dépôt git** | ⚠️ |

### fitness-camp

| Dépôt | Détecté | Réalité | |
|---|---|---|---|
| fitness-camp-bo-v2 | `.` Next.js | Next | ✅ |
| fitnesscamp-app | `.` Flutter | Flutter | ✅ |
| fitnesscamp-backend | `adonis/` TypeScript, `firebase/` Firebase, `supabase/` Supabase | `adonis/` est **AdonisJS** (`adonisrc.ts`) | ⚠️ |

### lp

| Dépôt | Détecté | Réalité | |
|---|---|---|---|
| lp-website | `.` TypeScript | **Nuxt** (Vue) | ❌ |
| lp-redirect | `.` TypeScript | Petit serveur **Express** en JS | ⚠️ |

## Ce qu'il faudrait changer, par ordre d'importance

1. **Voir les dépôts.** Passer `findRepos` de 3 à 5 niveaux (ou proposer
   `~/Sites/les-ignobles/clients` et `internal` comme racines par défaut). Sans ça, Basta et pol ne
   peuvent pas être ajoutés, et le reste ne compte pas. Au même endroit : un sous-dossier qui a
   son propre `.git` est un dépôt à part, pas un sous-projet (`artisans-et-vous/craftsman-app`).

2. **Reconnaître les librairies JS.** Aujourd'hui `isLibrary` n'existe que pour Flutter. Règle
   simple, sans IA, qui marche sur nos dépôts : est une librairie un `package.json` qui a
   `main`/`exports` ou `types` **et** aucun script `dev`/`start`, ou qui est rangé sous `packages/`,
   `libs/` ou `sdk/` (hors `examples/`). Ça corrige les 9 `packages/*` d'appwin-v2,
   `packages/business` d'echo et les SDK web / React Native.

3. **Compléter le catalogue avec ce qu'on a vraiment.** Par ordre de fréquence chez nous :
   - Expo / React Native : `expo` ou `react-native` dans les dépendances (echo, appwin) ;
   - Nuxt : `nuxt` dans les dépendances (lp-website, pol-internal) ;
   - Node / Express : `express`, `fastify` ou `hono` sans framework au-dessus (lp-redirect,
     pol-api-circum, mail-inbound) — mieux que « TypeScript » ;
   - Laravel : `composer.json` + `artisan` (pol-api) ;
   - Python : `requirements.txt`, `pyproject.toml` (pol-ia) ;
   - AdonisJS : `@adonisjs/core` (fitnesscamp-backend) ;
   - Android (Kotlin/Gradle) et iOS (Swift) : `build.gradle.kts`, `Package.swift`, `*.xcodeproj`
     (SDK appwin) ;
   - Infra : `*.tf`, dossier `k8s/` (appwin-infra, pol/infra).
   L'ordre des tests compte : Next et Nuxt avant Express (pol `apps/docs` a les deux), Expo avant
   « TypeScript ». Chaque nouvelle stack sans skill doit s'afficher comme telle, pas en silence.

4. **Écarter le bruit.** Ajouter à la liste des dossiers sautés : `vendor`, `venv`, `.venv`,
   `__pycache__`, `Pods`, `coverage`, `.next` (le faux positif de pol-api vient de `vendor/`).
   Pour les dossiers d'outillage (`erd/`, `labs/`, `scripts/`, `docs/`, `examples/`), ne pas les
   cacher mais les montrer **décochés par défaut** avec l'étiquette « outil » ou « exemple » :
   l'humain tranche en un clic.

5. **Plusieurs stacks dans un dossier.** `detect()` rend la première stack trouvée ; un dossier
   avec `firebase.json` et `supabase/config.toml` (craftman-backend) perd Firebase. Rendre une
   liste de stacks, chacune avec sa preuve. Variante utile : regrouper `backend/firebase` +
   `backend/supabase` sous `backend/` quand ce dossier a son propre `CLAUDE.md` (Basta) — à
   décider avec Theo, ce n'est pas une erreur aujourd'hui.

6. **Moins urgent : les monorepos Nest.** `pol/pol/services` est un seul sous-projet pour 9
   microservices. Lire `nest-cli.json` (`projects`) permettrait de les lister, mais un ticket
   cible rarement un service sans toucher `libs/shared` : garder un seul sous-projet est
   défendable.

## Ce qui marche et qu'il faut garder

- Explorer sous la racine même quand elle a un `package.json` (turbo) : c'est ce qui fait sortir
  les vraies apps d'echo et d'appwin-v2.
- S'arrêter dès qu'un dossier est reconnu : ça évite de lister `firebase/functions/` en plus de
  `firebase/`, et les `example/` des packages Flutter.
- La règle Flutter `lib/main.dart` → app, sinon librairie : juste sur tous les cas rencontrés (Basta, pol, fitness-camp, SDK appwin).
- Chaque verdict nomme sa preuve : c'est ce qui a permis de repérer en une ligne le faux positif
  `vendor/swagger-ui` de pol-api.
