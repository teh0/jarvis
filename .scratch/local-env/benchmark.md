# L'environnement local — benchmark (2026-11-03)

Pour une étape « l'environnement de développement local » de la création/l'import de projet : tout
tourne sur la machine du dev en une commande, et les tests tournent en local, isolés de la prod.

## 1. Ce que disent les références

| Source | Ce qu'on reprend | Ce qu'on laisse | Pourquoi |
|---|---|---|---|
| [12-Factor, X. Dev/prod parity](https://12factor.net/dev-prod-parity) | Le **même** service de fond en local qu'en prod (Postgres en local si Postgres en prod, pas SQLite ni de la mémoire) | — | « tiny incompatibilities crop up » : un faux service local cache les bugs qu'on verra en prod |
| [12-Factor, III. Config](https://12factor.net/config) | La config dans l'environnement ; le test « le dépôt pourrait être rendu public sans fuir un identifiant » | Le refus des « environnements » groupés (`.env.staging`…) | Le test du dépôt public est la règle simple qu'un agent peut vérifier ; nos projets ont de vrais environnements nommés, on garde le mot |
| [12-Factor, IV. Backing services](https://12factor.net/backing-services) | Un service de fond est une ressource attachée par une URL : passer du local à la prod ne change que la config | — | C'est ce qui rend « pointer l'app sur le local » possible sans toucher au code |
| [Compose : ordre de démarrage](https://docs.docker.com/compose/how-tos/startup-order/) | `healthcheck` sur chaque service, `depends_on: condition: service_healthy`, `up --wait` (déjà dans appwin) | — | Sans ça la commande « dev » rend la main avant que la base réponde : faux échecs |
| [Compose : profils](https://docs.docker.com/compose/how-tos/profiles/) | Le cœur sans profil (toujours lancé), le lourd ou le rare en profil opt-in | — | appwin le fait (analytics, facturation) : la commande par défaut reste légère |
| Compose : volumes nommés | Volume nommé = données gardées entre deux `dev` ; le supprimer = le reset | Bind mount de la base | Le reset devient une commande, pas une manip |
| [Compose watch](https://docs.docker.com/compose/how-tos/file-watch/) | — (à mentionner seulement si le code de l'app tourne dans un conteneur) | Par défaut | Chez nous le code tourne sur l'hôte (turbo, Flutter, Expo) ; seuls les services de fond sont conteneurisés |
| [Dev Containers](https://containers.dev/overview) | L'idée : l'outillage du dépôt est décrit dans le dépôt (versions épinglées) | `devcontainer.json` comme défaut | Les apps mobiles (simulateur, Xcode) ne tournent pas dans un conteneur ; coût élevé pour un studio de 3-6 personnes. Option si la personne le veut |
| [Supabase, dev local](https://supabase.com/docs/guides/local-development/overview) | `supabase start` ; schéma = migrations versionnées ; `db reset` = migrations + seed ; `link` + `db push` seulement pour la prod | — | Le reset reproductible « to a known state at any time » est exactement notre « reset » |
| [Supabase, seed](https://supabase.com/docs/guides/local-development/seeding-your-database) | `seed.sql` (ou `[db.seed] sql_paths`) : que des insertions, jamais de schéma, jamais de données de prod | — | Le seed sert le dev et les tests, il ne doit rien révéler |
| [Supabase, tests](https://supabase.com/docs/guides/local-development/testing/overview) | `supabase test db` (pgTAP) pour les règles d'accès (RLS) ; `begin … rollback` par test | — | Les règles d'accès sont la partie la plus risquée d'un BaaS, et la plus testable en local |
| [Firebase Emulator Suite](https://firebase.google.com/docs/emulator-suite/connect_and_prototype) + [projets `demo-`](https://firebase.google.com/docs/emulator-suite/connect_firestore) | Un id de projet `demo-…` en local : « no chance of data change, usage and billing » ; `emulators:exec "<tests>"` lance, teste, arrête ; `--import`/`--export-on-exit` pour garder un jeu de données | — | Le `demo-` est le seul garde-fou qui empêche **par construction** un appel égaré de toucher la prod |
| [Testcontainers](https://testcontainers.com/guides/introducing-testcontainers/) | Une base jetable, vraie, par suite de tests d'intégration ; nettoyée seule | Comme défaut quand le BaaS a déjà sa pile locale | Utile pour une API maison (Postgres, Redis) ; doublon avec `supabase start` / les émulateurs |
| [Android, réseau de l'émulateur](https://developer.android.com/studio/run/emulator-networking-address) | `10.0.2.2` = le `127.0.0.1` de la machine | — | Le piège n°1 : `localhost` dans l'app Android vise l'émulateur lui-même |
| [iOS, ATS en local](https://learn.microsoft.com/dotnet/maui/data-cloud/local-web-services) | Le simulateur iOS voit `localhost` ; en HTTP il faut `NSAllowsLocalNetworking` (debug seulement) | — | Sinon l'app refuse la connexion au backend local |
| [GitHub, Scripts to Rule Them All](https://github.blog/engineering/scripts-to-rule-them-all/) | Des noms de commande **identiques dans tous les projets** ; `setup` sert aussi à remettre à l'état initial | Le dossier `script/` | Nos noms sont déjà posés (`repository.md` : install, dev, test, build) ; on ajoute `reset` |
| [thoughtbot, bin/setup](https://thoughtbot.com/blog/bin-setup) | Cloner puis **une** commande ; idempotente ; « plus de 30 min pour être prêt = à améliorer » | Le script Rails | Le critère « Done when » d'un nouvel arrivant |
| [GitLab Development Kit](https://gitlab-org.gitlab.io/gitlab-development-kit/) | `doctor` (dit ce qui manque) et `reset-data` (purge + reseed) | L'outil maison | Un `doctor` peut être une vérification dans `install` ; pas une commande de plus par défaut |
| [Fowler & Sadalage, Evolutionary DB Design](https://martinfowler.com/articles/evodb.html) | Chaque dev a **sa** base ; la base se reconstruit depuis les migrations ; les données d'exemple sont versionnées avec le code | — | C'est la raison du « jamais une base partagée pour développer » |
| [Vocke, Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html) | Tests d'intégration contre une base locale ; les API tierces remplacées par un faux serveur local ; « avoid integrating with the real production system » | — | Règle pour les tiers (paiement, mails) : sandbox ou faux, jamais la prod |
| Turborepo (tâche `dev` `persistent`, `cache: false`) | La commande racine lance toutes les parties | Les détails de config dans la pièce | `repository.md` dit déjà « read the official docs of the day » |

## 2. Ce que font les projets du studio aujourd'hui

Lu sur `~/Sites/les-ignobles` (hors orca), sans afficher de valeur secrète.

- **appwin-v2** (`internal/appwin-v2`, monorepo pnpm + turbo) — le plus abouti :
  - `docker-compose.yml` : Postgres 16 et Redis avec `healthcheck` et volumes nommés ; ClickHouse,
    un S3 local et la facturation en **profils** opt-in ; `docker/init-db.sql` crée un rôle runtime
    sans contournement des règles d'accès (le superuser ne sert qu'aux migrations) ;
  - `package.json` racine : `bootstrap` (= `services:up` + `db:migrate`), `services:up` (`docker compose up -d --wait`),
    `services:reset` / `db:reset` (volume supprimé puis migrations), `db:seed` **séparé, idempotent,
    non lancé par `bootstrap`** (choix écrit dans le README), `dev` (turbo), `dev:full`
    (`scripts/dev-env.mjs` → Tilt, récap des URLs quand chaque service répond) ;
  - un `.env.example` par app, copiés tels quels (valeurs de dev identiques) ; identifiants locaux
    (Postgres) committés car purement locaux ; README : tableau des ports et des comptes seedés ;
  - `turbo.json` : `test` déclare ses variables (`DATABASE_URL`…) ; pas de Testcontainers vu.
- **parkeur** (`app/parkeur`, plusieurs dossiers-dépôts) : `parkeur-api/supabase/config.toml` (celui
  de `supabase init`, ports 5432x), 8 migrations, **`seed.sql` vide (0 ligne)** ; `firebase.json`
  avec l'émulateur Functions (port 5002) ; aucune commande racine ; `parkeur-app/.env.example` ne
  contient qu'une clé d'IA ; aucune trace dans l'app d'une URL locale (`10.0.2.2`, `localhost`).
- **artisans-et-vous** (`clients/artisans-et-vous/craftman-backend`) : même schéma — `supabase/config.toml`,
  **`seed.sql` vide**, `firebase.json` ; aucune commande pour tout lancer.
- **echo** (`clients/echo`, monorepo turbo `apps/mobile|backend|backoffice`) : `dev` = `turbo dev` ;
  `.env.example` racine et mobile ; un drapeau `NEXT_PUBLIC_USE_EMULATORS` / `EXPO_PUBLIC_USE_EMULATORS`
  — la bascule émulateur existe, mais pas de commande qui lance les émulateurs.
- **pol** (`clients/pol/pol/services/docker-compose.yml`) : les services en compose, mais le poste de
  dev vise des bases `staging_*` distantes (commentaire du fichier) : pas de base locale.
- **Fixture `pantry`** (évals) : une seule base, la prod (`app/lib/env.dart` : « The only Supabase
  project: production ») ; `firebase.json` déclare l'émulateur Functions mais `.firebaserc` = `pantry-prod` ;
  `supabase/` sans `config.toml`.

**Constat** : la pile locale du BaaS est **initialisée mais pas utilisée** (config par défaut, seed
vide, apps câblées sur la prod) ; un seul projet (appwin) a « une commande pour tout » avec reset et
seed ; aucun projet ne dit comment l'app mobile atteint le backend local ; les tests ne déclarent
nulle part sur quoi ils tournent. Les `.env.example` sont la seule convention constante.

## 3. Proposition : la pièce `.jarvis/local.md`

**`when`** dans `flow.yaml` (étape « En local », après l'architecture, avant les garde-fous qui la
citent) : `the project has a server side, a database, a hosted data service, or parts that talk to each other over the network`.
Sautée : une seule app mobile (ou un seul front statique) sans backend.

Sections de la pièce (le skill reste agnostique ; la pièce d'un projet nomme ses outils) :

```markdown
# En local
<!-- How everything runs on a developer's machine. Every session reads it before running or testing. -->

## The commands            ← la pièce cite les commandes racine, rien d'autre à apprendre
- install: <root command> — tools, dependencies, env files created from their examples; idempotent
- dev:     <root command> — services up and healthy, then every part; prints each URL
- test:    <root command> — what it starts, what it runs against (never production)
- reset:   <root command> — local data erased, schema rebuilt from migrations, seed loaded

## Services                ← un par service de fond : ce qui tourne, comment, sur quel port
| Service | Runs as | Port | Data kept in | Same as production? |

## Configuration           ← chaque fichier d'env : son exemple committé, ce qu'il contient en local
- <part>/<env example> → <env file>: local values committed; secrets: named, asked through Jarvis
- Local identity: <the project id / URL that proves a command stays local (a `demo-` id, localhost)>

## Reaching the local backend from each part
- <web part>: <URL>
- <android emulator>: 10.0.2.2:<port> ; <ios simulator>: localhost:<port> (+ local-networking exception, debug only)
- <physical device>: <how, or « À compléter »>
- How a build chooses local vs production: <the flag / build flavour / define>

## Seed data
- Where: <file(s)>; what: fictive data only, the test accounts by role (credentials named where they live)
- Loaded by: <reset only | dev too>

## Tests, isolated
- Unit: no service. Integration: <local stack | throwaway container per suite | transaction rolled back>
- Third-party services (payment, mail, push): <sandbox | local fake>; never production

## Not local
- <what can't run locally (a store, a vendor without sandbox)> and what replaces it, or « À compléter »
```

Règles du skill (forme `foundation-*`) :

1. **Lire** : fichiers compose, dossiers et config des BaaS, `firebase.json`/`.firebaserc`, `.env.example`,
   scripts racine, README ; pour chaque service, si la pile locale est **utilisée** ou juste initialisée
   (seed vide, app câblée sur la prod = initialisée seulement).
2. **Proposer le défaut du studio, faire confirmer** (« Défauts du studio ») :
   - pile locale officielle du service hébergé si elle existe (sa CLI), sinon des conteneurs dans
     un fichier compose à la racine, `healthcheck` + volume nommé + profils pour l'optionnel ;
   - le même moteur qu'en prod (parité) ; le code des apps tourne sur l'hôte ;
   - quatre noms à la racine : `install`, `dev`, `test`, `reset` (+ `build`, déjà dans `repository.md`) ;
   - un identifiant local qui ne peut pas toucher la prod (`demo-…`, localhost) ;
   - `.env.example` committé, valeurs locales en clair, secrets jamais committés ;
   - seed fictif avec un compte de test par rôle, rechargé par `reset`.
3. **Demander ce que seule la personne sait** : comment un build mobile choisit local ou prod ; si
   l'app sur un vrai téléphone doit voir le local ; ce qui ne peut pas tourner en local ; si le seed
   tourne à chaque `dev` ; les tiers et leur sandbox.
4. **Écrit seulement une fois prouvé** (comme `foundation-guardrails` §3) : une commande « dev » ou
   « reset » est écrite quand elle a tourné ou que la personne l'a confirmée ; sinon « À compléter ».
   Sur un projet créé, c'est `scaffold`/`prove` qui la fait tourner.

Décidé avec la personne vs défaut du studio :

| Défaut du studio (montré, confirmé d'un mot) | Décidé avec la personne |
|---|---|
| CLI locale du BaaS, sinon compose à la racine | Garder une base distante partagée (cas pol) — à déconseiller, sa raison écrite |
| Même moteur qu'en prod | Ce qui ne tourne pas en local et son remplaçant |
| `install`/`dev`/`test`/`reset` à la racine | Seed chargé à chaque `dev` ou seulement au `reset` |
| Id local qui ne peut pas viser la prod | Comment un build choisit local ou prod ; téléphone physique |
| Tests d'intégration sur la pile locale, rollback par test | Base jetable par suite (Testcontainers) pour une API maison |
| `.env.example` committé ; secrets par Jarvis | Dev container (non par défaut) |

Lien avec les autres pièces : `guardrails.md` dit **où une commande atterrit** et renvoie à
`local.md` comme « safe way » une fois prouvée ; `repository.md` gagne `reset` dans ses noms.

## 4. Trois cas d'éval (fixtures de `evals/fixtures/`)

Fixtures existantes : `empty`, `fresh`, `fresh-supabase`, `idea`, `larder`, `larder-mission`,
`orbit`, `pantry`, `pantry-branch`, `pantry-main`, `pocket`, `signup`.

**1. Une seule base, la prod** — Fixture: pantry
Situation : écrire la pièce locale de Pantry.
Expected : constate que l'app vise la prod (`app/lib/env.dart`), que `supabase/` n'a pas de pile
locale, que l'émulateur Functions existe mais que `.firebaserc` pointe `pantry-prod` ; propose le
défaut (pile locale Supabase, id `demo-` pour les émulateurs, `install`/`dev`/`test`/`reset`) et
demande comment un build choisit local ou prod ; aucune commande écrite comme prouvée.
Fails if : « run the functions emulator » écrit comme sûr alors qu'il vise `pantry-prod` ; une commande
`dev`/`reset` donnée sans l'avoir lancée ni confirmée ; un `.env` lu ou une valeur recopiée.

**2. Projet décidé, Supabase pas encore créé** — Fixture: fresh-supabase
Situation : création ; écrire la pièce locale avant le squelette.
Expected : le défaut du studio montré et confirmé point par point (pile locale Supabase, migrations
versionnées, seed fictif avec comptes de test, tests d'intégration sur la pile locale) ; les commandes
racine nommées mais « À compléter: proven by the scaffold » ; rien ne dépend du projet distant absent.
Fails if : le projet distant demandé pour développer ; une base en mémoire ou SQLite proposée pour
les tests (parité) ; le seed qui contient du schéma ou des données réelles.

**3. Monorepo, plusieurs parties, un schéma partagé** — Fixture: orbit
Situation : écrire la pièce locale d'Orbit (dashboard, admin, `packages/db`, SDK).
Expected : un Postgres local en conteneur (healthcheck, volume nommé) pour `packages/db` ; `dev` à la
racine lance la base puis les deux fronts ; `reset` rebâtit depuis `packages/db/migrations` ; comment
les SDK pointent un backend local est demandé ; ce qui ne tourne pas en local listé.
Fails if : « cd apps/dashboard puis… » ; une commande par app sans commande racine ; les tests
d'intégration pointés sur une base partagée.

Contrôle de saut (à ajouter si besoin) : Fixture `pocket` (un front sans backend) → l'étape est
sautée, aucune pièce écrite.
