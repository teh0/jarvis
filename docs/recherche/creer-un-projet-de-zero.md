# Recherche : créer un projet de zéro, les commandes officielles et le dépôt GitHub

Date : 2026-10-11. Ticket : `.scratch/onboarding/issues/04-creer-un-projet-de-zero-les-commandes.md`.
Sources : docs officielles (liens en fin de page) et essais sur la machine de Theo, dans un dossier
temporaire supprimé ensuite. Les durées sont mesurées ici, avec des caches déjà remplis (pub, pnpm) :
sur une machine neuve, compter nettement plus.

## Résumé

- Flutter, Next.js, NestJS et Supabase posent leur squelette **sans aucune question** si on passe les
  bonnes options, en quelques secondes, et **sans compte**.
- Firebase est l'exception : `firebase init` reste interactif même avec `--non-interactive`. L'atelier
  doit soit écrire lui-même `firebase.json` et `.firebaserc`, soit laisser Theo lancer `firebase init`
  dans un terminal.
- Ce qui demande un compte (donc Theo) : créer le projet Supabase en ligne, créer le projet Firebase
  en ligne, relier l'app Flutter à Firebase. Le squelette local, lui, n'en a pas besoin.
- Attention, deux commandes initialisent leur propre dépôt git (Next.js, NestJS) : dans un monorepo,
  il faut le désactiver et faire un seul `git init` à la racine.
- Monorepo : la convention la plus courante est `apps/…` + `packages/…` avec un `pnpm-workspace.yaml`
  à la racine ; Turborepo s'ajoute par-dessus, il n'est pas obligatoire.
- `gh repo create Org/nom --private --source=. --push` crée le dépôt privé et pousse en une commande.
  Sur cette machine, Theo est admin des 10 organisations, dont `Les-Ignobles`.

## Ce qui est installé sur la machine

| Outil | Présent | Version | Remarque |
|---|---|---|---|
| `flutter` / `dart` | oui | Flutter 3.44.0 (stable) / Dart 3.12.0 | |
| `node` | oui | 22.14.0 (via nvm) | |
| `pnpm` | oui | 10.24.0 | |
| `gh` | oui | 2.88.1 | connecté (compte `teh0`, scopes `repo`, `admin:org`, `workflow`) |
| `supabase` | oui | 2.15.8 | **très ancienne** : 2.120.0 disponible |
| `firebase` | oui | 15.5.1 | connecté, plusieurs comptes Google |
| `nest` | non | — | s'utilise sans installation via `npx @nestjs/cli` |
| `turbo` | non | — | s'utilise via `npx`, ou en dépendance du projet |
| `flutterfire` | non | — | nécessaire pour relier une app Flutter à Firebase |

## 1. Par stack

### Flutter

| | |
|---|---|
| Commande | `flutter create --org com.lesignobles --project-name mon_app --platforms ios,android --empty apps/mobile` |
| Sans question | oui, toujours (pas de mode interactif) |
| Options utiles | `--empty` (un `main.dart` minimal, sans le compteur de démo) ; `--org` (préfixe du bundle iOS et du package Android, **difficile à changer après**) ; `--project-name` (nom de package Dart, `minuscules_avec_tirets_bas`) ; `--platforms ios,android,web,macos…` ; `--template app\|package\|plugin` ; `--no-pub` (ne télécharge pas les dépendances) ; `--offline` |
| Ce qu'elle laisse | `lib/main.dart`, `android/`, `ios/`, `pubspec.yaml`, `pubspec.lock`, `.dart_tool/`, `analysis_options.yaml`, `.gitignore`, `.metadata`, `.idea/`, `mon_app.iml`, `README.md` (444 Ko) |
| Git | **non initialisé** |
| Dépendances | installées (`flutter pub get` lancé d'office, sauf `--no-pub`) |
| Durée mesurée | 1,8 s |
| Compte | aucun |

### Next.js

| | |
|---|---|
| Commande | `npx create-next-app@latest apps/web --yes --ts --tailwind --eslint --app --src-dir --use-pnpm --skip-install --disable-git` |
| Sans question | oui avec `--yes` (prend les choix par défaut ou les préférences déjà enregistrées : préférer donner chaque option explicitement, ou `--reset-preferences`) |
| Options utiles | `--ts`/`--js`, `--tailwind`, `--eslint`/`--biome`/`--no-linter`, `--app`, `--api` (routes seules, pas de pages), `--empty`, `--src-dir`, `--import-alias`, `--use-pnpm`/`--use-npm`…, `--skip-install`, `--disable-git`, `--agents-md` (défaut) |
| Ce qu'elle laisse (v16.4.0) | `src/app/`, `public/`, `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `next-env.d.ts`, `README.md`, **`AGENTS.md`** (consignes pour les agents IA), **`pnpm-workspace.yaml`** (avec `ignoredBuiltDependencies: sharp, unrs-resolver`) |
| Git | **initialisé** dans le dossier de l'app (« Initialized a git repository »), sauf `--disable-git` |
| Dépendances | installées, sauf `--skip-install` ; mesuré : 6,5 s, `node_modules` de 454 Mo |
| Durée mesurée | 3 s sans installation |
| Compte | aucun |
| Piège monorepo | le `pnpm-workspace.yaml` posé dans `apps/web` fait de l'app un workspace à elle seule : il faut le supprimer et reporter son contenu dans celui de la racine |

### NestJS

| | |
|---|---|
| Commande | `npx @nestjs/cli@11 new api --directory apps/api --package-manager pnpm --skip-install --skip-git --strict` |
| Sans question | oui **si** `--package-manager` est donné (sinon il demande lequel) |
| Options utiles | `--directory`, `--package-manager pnpm\|npm\|yarn`, `--skip-install`, `--skip-git`, `--strict` (TypeScript strict), `--language`, `--dry-run` |
| Ce qu'elle laisse | `src/` (module, contrôleur, service, `main.ts`, un test), `test/` (test e2e), `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `README.md`, `package.json` (Nest 11) |
| Git | **initialisé**, sauf `--skip-git` |
| Dépendances | installées, sauf `--skip-install` ; mesuré : 3,8 s, 184 Mo |
| Durée mesurée | 5 s sans installation |
| Compte | aucun |
| Piège constaté | la dernière CLI (`@nestjs/cli` 12.0.8) **plante** ici sur Node 22.14 (`ERR_REQUIRE_CYCLE_MODULE`), alors que sa note de version annonce Node 22.12+. La 11 fonctionne. Épingler la version majeure dans la commande, et vérifier la 12 sur un Node plus récent avant de basculer |

### Supabase

| | |
|---|---|
| Commande | `supabase init` (à la racine du projet) |
| Sans question | dans la version installée (2.15.8), deux questions (réglages Deno pour VS Code / IntelliJ) qui prennent « non » si l'entrée est fermée ; dans la doc à jour, ces questions n'apparaissent qu'avec `-i` |
| Options utiles | `--force` (écrase `config.toml`), `--workdir` (choisir le dossier), `--with-vscode-settings` |
| Ce qu'elle laisse | `supabase/config.toml` et `supabase/.temp/` ; les dossiers `migrations/`, `functions/` viennent plus tard |
| Git | non |
| Dépendances | aucune |
| Durée mesurée | 0,3 s |
| Compte | **aucun pour le squelette.** Il faut un compte (donc Theo) pour : `supabase login`, `supabase projects create` (choix de l'organisation, de la région, d'un mot de passe de base), `supabase link`. Faire tourner la base en local (`supabase start`) demande Docker, pas de compte |

### Firebase

| | |
|---|---|
| Commande | `firebase init firestore` (ou `functions`, `hosting`, `storage`, `emulators`…) |
| Sans question | **non.** Essayé avec `--non-interactive` : il demande quel compte Google utiliser (plusieurs sont connectés). Avec `--account` et `--project demo-atelier`, il saute le projet puis bloque sur « quel fichier pour les règles Firestore ? » et s'arrête en erreur. Une seule fonctionnalité par appel |
| Ce qu'elle laisse (d'après la doc) | `firebase.json`, `.firebaserc`, et selon la fonctionnalité `firestore.rules`, `firestore.indexes.json`, `functions/`… |
| Git | non |
| Durée | quelques secondes, questions comprises |
| Compte | `firebase init` exige un compte connecté, sauf avec un identifiant de projet `demo-…` (émulateurs seuls, aucune ressource réelle). Il faut un compte (donc Theo) pour : `firebase projects:create`, `firebase apps:create`, et `flutterfire configure` (relie l'app Flutter, écrit `firebase_options.dart` ; outil non installé ici). Le passage au forfait payant (Blaze, requis pour Functions) se fait dans la console |

## 2. Le monorepo de plusieurs stacks

La convention la plus répandue aujourd'hui, celle de Turborepo (et de Nx) : les applications dans
`apps/`, le code partagé dans `packages/`, un seul gestionnaire de paquets pour la racine.

```
mon-projet/
├── apps/
│   ├── mobile/          # flutter create
│   ├── backoffice/      # create-next-app
│   └── api/             # nest new (si besoin)
├── packages/            # code partagé (types, config) — vide au départ
├── supabase/            # supabase init, à la racine
├── package.json         # "private": true
├── pnpm-workspace.yaml  # packages: ["apps/*", "packages/*"]
└── .gitignore
```

- **pnpm workspaces** suffit pour que les apps JS partagent un seul `node_modules` et un seul
  fichier de verrouillage. C'est le socle.
- **Turborepo** s'ajoute par-dessus (`turbo.json` + `turbo` en dépendance) pour lancer `build`,
  `dev`, `lint` sur toutes les apps avec un cache. Utile à partir de deux apps JS ; inutile avec une
  seule. `npx create-turbo@latest` pose un monorepo complet, mais avec des apps d'exemple : il choisit
  à la place de l'utilisateur.
- **Flutter** n'est pas un paquet JS : il vit dans `apps/mobile` avec son `pubspec.yaml`, pnpm l'ignore
  (il n'a pas de `package.json`). Pour plusieurs paquets Dart, Dart a ses propres workspaces (Dart 3.6+,
  un `pubspec.yaml` racine avec `workspace:` ; la doc ne parle pas des apps Flutter).
- **Supabase** : le dossier `supabase/` se met à la racine (la CLI le cherche dans le dossier courant,
  ou celui donné par `--workdir`). Même chose pour `firebase.json`.
- **Git** : un seul dépôt, à la racine. Donc `--disable-git` pour Next.js, `--skip-git` pour NestJS,
  puis `git init` une fois.

## 3. Le dépôt GitHub

Commande, depuis le dossier du projet, après un premier commit :

```
gh repo create Les-Ignobles/mon-projet --private --source=. --remote=origin --push --description "…"
```

- Sans préfixe d'organisation, le dépôt va sur le compte personnel. `--private` est obligatoire pour
  ne pas avoir de question. `--internal` n'existe qu'en GitHub Enterprise.
- `--source=.` exige un dossier déjà sous git ; `--push` pousse les commits existants (il en faut au
  moins un). La branche par défaut suit le réglage du compte ou de l'organisation.
- `--team nom` donne l'accès à une équipe de l'organisation.
- **Droits** : le jeton de `gh` doit avoir le scope `repo` (c'est le cas ici). Dans une organisation,
  les propriétaires peuvent toujours créer un dépôt ; les membres seulement si l'organisation l'autorise
  (réglage « Repository creation »). Si l'organisation restreint les applications OAuth tierces, `gh`
  doit y être autorisé.
- **Constat ici** : Theo est admin des 10 organisations visibles (dont `Les-Ignobles`, forfait gratuit,
  création de dépôts privés ouverte aux membres). Pour l'organisation d'un client où il n'est pas
  membre, il faut soit une invitation avec le droit de créer, soit que le client crée le dépôt vide et
  donne l'accès ; l'atelier fait alors `git remote add` + `git push` au lieu de `gh repo create`.

## 4. Recommandation pour l'étape 0 du tunnel

1. **Demander, pas deviner** : le nom du projet, les stacks cochées, le dossier, l'organisation
   GitHub, l'identifiant d'organisation pour Flutter (`com.client`). Rien d'autre.
2. **Poser le squelette sans IA, dans cet ordre** : dossier + `git init` ; chaque app dans `apps/…`
   avec les commandes ci-dessus (git désactivé, installation sautée) ; `supabase init` à la racine ;
   `package.json` + `pnpm-workspace.yaml` racine si au moins une app JS (déplacer le
   `pnpm-workspace.yaml` posé par Next.js) ; un seul `pnpm install` à la fin. Pas de Turborepo
   d'office : le proposer comme option, ou l'ajouter quand une deuxième app JS arrive.
3. **Firebase** : ne pas lancer `firebase init`. Écrire un `firebase.json` minimal (ou rien), et
   laisser l'étape « relier à Firebase » à Theo, comme une case à cocher.
4. **Montrer ce qui reste à faire par Theo**, en clair : créer le projet Supabase en ligne et le relier
   (`supabase login`, `supabase link`), créer le projet Firebase et lancer `flutterfire configure`.
   Ce sont les seules étapes qui ne peuvent pas se faire sans lui.
5. **Premier commit puis `gh repo create … --private --source=. --push`**, uniquement après
   confirmation, car c'est la seule action visible hors de la machine.
6. **Épingler les versions** dans les commandes (`create-next-app@16`, `@nestjs/cli@11`) pour qu'un
   squelette d'aujourd'hui ressemble à celui de demain, et vérifier les outils avant de commencer
   (`flutter`, `node` ≥ 20.19 ou 22.12, `pnpm`, `supabase` à jour).

## Sources

- create-next-app : https://nextjs.org/docs/app/api-reference/cli/create-next-app (v16.4.0, mise à jour 2026-09-29)
- Flutter, créer une app : https://docs.flutter.dev/reference/create-new-app — et `flutter create --help`
- NestJS CLI : `nest new --help` (v11) ; note de version 12.0.0 : https://newreleases.io/project/npm/@nestjs/cli/release/12.0.0
- Supabase CLI, `supabase init` : https://supabase.com/docs/reference/cli/supabase-init
- Firebase CLI : `firebase --help`, `firebase init --help` ; projets `demo-` sans connexion : https://github.com/firebase/firebase-tools/pull/9251
- Turborepo, structurer un dépôt : https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository
- Dart pub workspaces : https://dart.dev/tools/pub/workspaces
- GitHub, création de dépôts dans une organisation : https://docs.github.com/en/organizations/managing-organization-settings/restricting-repository-creation-in-your-organization
- `gh repo create --help` (gh 2.88.1)
