# Relevé des architectures réelles (2026-11-02)

Lecture seule de trois projets. Chemins relatifs à chaque dépôt.

## Basta (Flutter + backend + back-office)

- **Règles écrites** : `.jarvis/architecture.md` (tranches verticales `domain/ infra/ presentation/`, « un usecase par action, un dépôt par entité », domaine sans SDK, IA derrière `IaService`, tests sans Supabase), `docs/adr/0001…0006`.
- **App** `app/lib/features/<f>/` : 25 features. Flux : `recipe/presentation/similar_recipes_provider.dart` (`ChangeNotifier`) → `recipe/domain/usecases/get_similar_recipes_usecase.dart` (`call()`) → `domain/repositories/recipe_repository.dart` (interface) → `infra/supabase_recipe_repository.dart` (sur `shared/infra/repositories/supabase-base-repository.dart`, tables et Edge Functions via `Supabase.instance.client`). Composition : `core/di/di.dart` (`get_it`). 45 usecases, 20 providers.
- **Firebase** : derrière une interface (`notifications/domain/services/push_token_source.dart`, implémentée par `infra/services/firebase_push_token_source.dart`).
- **Erreurs** : `core/network/api_helper.dart` change toute erreur en `Exception(message)` ou `Exception('Unknown error')` ; les providers attrapent, journalisent, rendent une liste vide. `core/errors/failure.dart` + dartz : seulement `auth`.
- **Tests** : `app/test/` à plat (14 fichiers), faux écrits à la main (`_FakeRecipeRepository implements RecipeRepository` dans `get_similar_recipes_usecase_test.dart`).
- **Écarts** : dossiers `domain/` vs `domains/` (3 features), `data/models` (news, profile), features sans domaine (fridge, grocery) ; `Supabase.instance` dans 6 fichiers de présentation ; `GetIt.I<…>` dans 47 fichiers de présentation, usecase construit sur place (`advices/presentation/advice_provider.dart:26`).
- **Backend** `backend/firebase/functions/src/` : même forme (`features/cooking/{domain,infra}`, `core/di/di.ts`, contrôleurs minces `core/http/controllers/cooking-controller.ts`, `ApiError(message, status)`), tests `node --test` à côté du usecase. `backend/supabase/` : migrations, `sql/`, 7 Edge Functions.
- **Back-office** `bo/features/<f>/{types,stores,repositories,components}` : composant → store Zustand → dépôt (`lib/repositories/base-repository.ts`, prend un `SupabaseClient`). Écart : les routes `app/api/*/route.ts` portent la logique sans usecase. Aucun test.

## appwin-v2 (Next.js + API NestJS + services)

- **Règles écrites** : `.jarvis/architecture.md` (« light clean architecture » : `controllers/ usecases/ domain/ repositories/ workers/`, un `<verb>-<noun>.usecase.ts` par action, spec à côté), `apps/api/AGENTS.md`, `apps/dashboard/AGENTS.md`, `docs/adr/0003-ddd-lite.md` (« service quand c'est trivial »), ADR-0007 (nommage).
- **Pas de Supabase ni Firebase** : Postgres + Drizzle + RLS maison (`runWithTenant`, `db/domains/<module>.ts`), Better Auth.
- **API** `apps/api/src/modules/` : 31 modules ; 162 usecases, 164 services, 109 repositories. Flux : `planner/tags/tags.controller.ts` (Zod) → `tags.service.ts` (façade qui relaie 4 usecases) → `tags/usecases/create-tag.usecase.ts` (ouvre la transaction, émet l'événement) → `tags.repository.ts` (concret, reçoit `tx`, pas d'interface).
- **Erreurs** : `HttpException` Nest levées dès les usecases, filtre global `common/all-exceptions.filter.ts`.
- **Tests** : `*.spec.ts` à côté (243), mocks `vi.fn` (117 fichiers), aucun faux ; SQL contre une base Docker jetable.
- **Frontière** : `scripts/check-data-boundaries.ts` + `data-boundaries.json` (arêtes tolérées).
- **Écarts** : seul `planner` suit la cible, « les 29 autres modules ont trois anciennes formes » (`apps/api/AGENTS.md`) ; `workspace/move-workspace-item-to-app.usecase.ts` écrit ses requêtes Drizzle lui-même et importe la table d'un autre module (`documents.table`).
- **Dashboard** `apps/dashboard/src/features/<f>/{index.ts, api.ts, hooks.ts, components/, lib/}` : client mince, TanStack Query, pas de domaine, aucun test.

## Ritmo (Swift natif)

- **Règles écrites** : `.jarvis/architecture.md`, `ios/RitmoKit/AGENTS.md`, `ios/Ritmo/AGENTS.md`.
- **Forme** : paquet `ios/RitmoKit/Sources/RitmoKit/{Timer,Library,History,Subscription,Persistence}` (valeurs `struct`, `@Model` seulement dans `Persistence/`) ; app `ios/Ritmo/{App,Features/<F>,Services}` ; vue + `XModel` `@Observable` (`Features/Player/PlayerModel.swift`) ; lectures `@Query` dans les vues ; services derrière protocole avec faux (`Services/HistoryStore.swift` : `HistoryStore`, `ModelContextHistoryStore`, `FakeHistoryStore`).
- **Pas de usecase ni de dépôt** ; horloge injectée (`now`, `sleep`).
- **Erreurs** : quasi pas de `throws` ; échec d'écriture journalisé (`Logger`), jamais de base recréée.
- **Tests** : Swift Testing, `Tests/RitmoKitTests/<Domaine>/`, `Architecture/ImportRuleTests.swift` vérifie les imports ; `ios/RitmoTests/` à plat.
- **Écarts** : `Features/Configuration/ConfigurationModel.swift:116` reçoit un `ModelContext` ; `.jarvis/architecture.md` (« Foundation et SwiftData ») contredit `RitmoKit/AGENTS.md` et le test (« Foundation et Observation ») ; `Subscription/` vide.

## Forme commune (« studio ») et différence Swift

Commun : rangement par feature/domaine ; un usecase par action nommé verbe+nom ; dépôt par entité ; règle « un bug se corrige là où il naît » ; contrôleur mince ; IA et fournisseurs derrière une abstraction ; tests jamais sur la prod ; règles dans `.jarvis/architecture.md` + `AGENTS.md` par partie. Swift : domaine en valeurs dans un module séparé, pas de usecase ni de dépôt en lecture, frontière tenue par le compilateur et un test.

## Choix ouverts

1. **Usecase : une classe par action, ou un service par feature ?** Reco : une classe par action, sans façade (Basta + cible appwin ; écarte ADR-0003 « service si trivial »).
2. **Interface de dépôt toujours, ou seulement devant un fournisseur ?** Reco : toujours dans le domaine (Basta) ; appwin a des dépôts concrets.
3. **Erreurs : exceptions typées du domaine, `Either/Failure`, ou `HttpException` dès le usecase ?** Reco : exceptions typées du domaine, traduites en HTTP par le filtre.
4. **Faux à la main ou mocks ?** Reco : faux (Basta, Ritmo) ; les `vi.fn` d'appwin migrent au fil des tickets.
5. **Tests à côté du code ou arbre `test/` ?** Reco : à côté en TS ; en Dart et Swift, arbre miroir par feature (pas à plat).
6. **Dépendances : constructeur ou conteneur appelé partout ?** Reco : constructeur ; `GetIt.I` seulement dans la composition.
7. **Accès BaaS depuis le client : direct sous RLS ou via le serveur ?** Reco : lecture directe sous RLS via un dépôt ; écriture à règle par une Edge/Cloud Function.
8. **Front web : client mince (appwin) ou domaine local (bo Basta) ?** Reco : client mince dès qu'une API porte les règles ; état serveur par cache de requêtes (TanStack) plutôt que store global.
9. **Entités : types maison mappés, ou types inférés de la base / contrats Zod ?** Reco : contrats partagés acceptés comme entités entre API et front ; types maison côté mobile.
10. **Routes `app/api` du bo sans usecase** : les ramener à contrôleur → usecase ? Reco : oui, au fil des tickets.
11. **Swift : écriture par `XStore`, lecture par `@Query`** ? Reco : oui ; corriger `ConfigurationModel` au prochain ticket qui le touche.
12. **Noms de dossiers figés (`domain/infra/presentation`) ou laissés à `architecture.yaml` ?** Reco : laissés au yaml, le guide ne nomme que les couches.
