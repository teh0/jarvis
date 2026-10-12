# Pack Next.js (App Router, TypeScript) — recherche

Date : 2026-10-12. Docs lues : Next.js 16.4 (`middleware.ts` s'appelle maintenant `proxy.ts`).

## 1. L'architecture recommandée

**Découpage par features, avec une couche d'accès aux données (DAL) `server-only` dans chaque feature.** `app/` ne contient que les routes, et elles restent minces : une page lit la DAL, un formulaire appelle une Server Action. Chaque `features/<nom>/` regroupe ses composants, ses actions (`actions.ts`), son accès aux données (`data.ts`, marqué `import 'server-only'`) et ses schémas zod. `shared/` contient le kit UI et les clients techniques (db, Supabase, session). Les imports vont toujours dans le même sens, `shared → features → app`, et une feature n'importe jamais une autre feature.

Pourquoi : Next.js ne prescrit aucune organisation. Il cite « split by feature or route » comme stratégie valable et demande surtout de rester cohérent ([project structure](https://nextjs.org/docs/app/getting-started/project-structure)). En revanche, il est catégorique sur la sécurité : pour un projet neuf, il recommande une DAL qui « only run on the server, perform authorization checks, return safe, minimal DTOs », avec des actions « thin » qui délèguent à la DAL ([data security](https://nextjs.org/docs/app/guides/data-security)). bulletproof-react apporte la forme `features/` et la règle d'import unidirectionnelle, déjà vérifiée par ESLint ([project-structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)). Le découpage en couches globales (`lib/domain`, `lib/data`) éparpille une même fonctionnalité dans 3 ou 4 dossiers. C'est un mauvais terrain pour un agent, qui doit voir tout le périmètre d'une feature d'un coup. Feature-Sliced Design entre en conflit avec Next : il faut renommer `app`/`pages` en `_app`/`_pages`, réexporter les pages, et prévoir des `index.server.ts` séparés ([FSD + Next.js](https://feature-sliced.design/docs/guides/tech/with-nextjs)). Pour une petite équipe, c'est trop de cérémonie.

## 2. Couches et règle de dépendance

**Léger (par défaut)**

| Couche | Peut importer |
|---|---|
| `app/` (routes, layouts, `route.ts`) | `features/*`, `shared/*` |
| `features/<x>/` | elle-même, `shared/*` — **jamais une autre feature, jamais `app/`** |
| `shared/` (ui, lib, config) | `shared/*` uniquement |
| `features/<x>/data.ts`, `shared/lib/db*` | portent `import 'server-only'` ; les fichiers `'use client'` ne peuvent pas les importer |

Les secrets (`process.env` hors `NEXT_PUBLIC_`) et les paquets db ne sont lus que dans `shared/lib/*` et `features/*/data.ts` (point d'audit cité par Next).

**Complet (en plus)**
- `features/<x>/domain.ts` : logique métier pure, sans Next ni db, testée en unitaire. La DAL et les actions la consomment.
- Point d'entrée imposé : une feature ne s'importe que par `index.ts` (côté client) et `server.ts` (côté serveur). Les fichiers internes restent privés.
- Tolérance contrôlée : une feature peut importer `features/<y>/server.ts` (lecture seule), mais seulement si la règle le déclare.
- `experimental.taint` et DTO sous forme de classes, pour que les objets sensibles ne passent jamais au client.
- dependency-cruiser en plus d'ESLint, pour repérer les cycles et les modules orphelins.

## 3. Squelette (back-office type)

```
src/
  app/
    (auth)/login/page.tsx
    (dashboard)/layout.tsx
    (dashboard)/clients/page.tsx          # lit features/clients/data
    (dashboard)/clients/[id]/page.tsx
    api/webhooks/stripe/route.ts           # seul usage de route.ts
    layout.tsx  error.tsx  not-found.tsx
  features/
    clients/
      components/client-table.tsx        # server par défaut
      components/client-form.tsx         # 'use client'
      actions.ts                          # 'use server' : zod → data → revalidate
      data.ts                             # 'server-only' : auth + requête + DTO
      schemas.ts                          # zod, partagé client/serveur
      clients.test.ts
    invoices/ ...
  shared/
    ui/                                   # shadcn/ui (button, dialog…)
    lib/db.ts | supabase/server.ts | supabase/client.ts
    lib/auth.ts                           # verifySession() en cache()
    config/env.ts                         # env validé par zod
proxy.ts                                  # contrôle optimiste uniquement
e2e/clients.spec.ts
```

## 4. Recommandations

- **DAL + `server-only`** : toute lecture et toute écriture passe par `data.ts`, qui vérifie la session et le droit sur la ressource (IDOR) et renvoie un DTO minimal. C'est la reco officielle, et elle centralise l'audit.
- **Server Actions pour les mutations, `route.ts` pour l'extérieur** : les actions servent aux formulaires et mutations de l'UI. `route.ts` sert aux webhooks, callbacks OAuth et clients tiers. Pas d'action pour lire : elles sont mises en file et s'exécutent l'une après l'autre ([BFF](https://nextjs.org/docs/app/guides/backend-for-frontend)). Une page ne fait jamais de `fetch` vers sa propre `route.ts`.
- **Chaque action = endpoint public** : à chaque appel, elle revérifie l'auth, parse avec zod et ne renvoie que `{ ok, errors }`. Next rappelle qu'une vérification faite au niveau de la page « does not extend » à l'action.
- **Validation zod** : `schemas.ts` sert à la fois au formulaire et au serveur, avec `safeParse` dans l'action. La doc auth de Next utilise zod 4.
- **Auth** : passer par une bibliothèque (Supabase Auth, Better Auth, Clerk…). `proxy.ts` ne fait que des redirections optimistes basées sur le cookie. La vraie vérification se fait dans la DAL, jamais dans un layout, parce qu'un layout ne se re-rend pas à la navigation ([auth](https://nextjs.org/docs/app/guides/authentication)). Avec Supabase : `getClaims()` côté serveur, et RLS activé, qui sert de deuxième barrière.
- **État** : l'état serveur passe par les Server Components et `revalidatePath`/`revalidateTag`. Pour l'état client, `useState` ou l'URL (`searchParams`) suffisent. On n'ajoute TanStack Query que pour le polling ou les API navigateur, et on ne met pas de store global par défaut.
- **Formulaires** : `<form action>` + `useActionState` + zod. On n'ajoute react-hook-form (avec `zodResolver`) que pour un formulaire très dynamique.
- **UI kit** : shadcn/ui + Tailwind. Le code est copié dans `shared/ui`, donc lisible et modifiable par un agent, et c'est le standard des templates Vercel.

## 5. Vérifier les imports en CI

- **`server-only`** : le build casse si un module serveur est importé côté client. Ça ne coûte rien, et c'est natif dans Next.
- **eslint-plugin-boundaries v7** : règle `boundaries/dependencies`. `element-types` et `entry-point` sont dépréciés ([rules](https://www.jsboundaries.dev/docs/rules/)). `no-unknown-files` signale tout fichier rangé hors des dossiers déclarés, ce qui sert de garde-fou contre un agent qui crée ses propres dossiers.
- **`import/no-restricted-paths`** : l'alternative de bulletproof-react. Elle oblige à déclarer une zone par feature, donc elle est moins adaptée.
- **dependency-cruiser** : seulement au degré complet (cycles, graphe).
- Lancer `eslint .` directement : `next lint` a été retiré en v16 (point à revérifier).

```js
// eslint.config.mjs
import boundaries from "eslint-plugin-boundaries";
export default [{
  files: ["src/**/*.{ts,tsx}"],
  plugins: { boundaries },
  settings: {
    "import/resolver": { typescript: true },
    "boundaries/elements": [
      { type: "app",     pattern: "src/app" },
      { type: "feature", pattern: "src/features/*", capture: ["name"] },
      { type: "shared",  pattern: "src/shared" },
    ],
  },
  rules: {
    "boundaries/no-unknown-files": "error",
    "boundaries/dependencies": ["error", {
      default: "disallow",
      rules: [
        { from: { element: { type: "app" } },
          allow: { to: { element: { type: ["feature", "shared"] } } } },
        { from: { element: { type: "feature" } },
          allow: { to: { element: { type: "feature",
            captured: { name: "{{ from.element.captured.name }}" } } } } },
        { from: { element: { type: "feature" } },
          allow: { to: { element: { type: "shared" } } } },
        { from: { element: { type: "shared" } },
          allow: { to: { element: { type: "shared" } } } },
      ],
    }],
  },
}];
```
Le sélecteur `{ element, to, captured }` et le gabarit `{{ … }}` viennent de la [doc v7](https://www.jsboundaries.dev/docs/rules/dependencies/). La syntaxe exacte de `capture` dans `elements` reste à valider sur un projet test. On peut ajouter une règle `no-restricted-imports` pour interdire `@/shared/lib/db` ailleurs que dans `**/data.ts`.

## 6. Tests

- **Vitest + Testing Library** : `domain.ts`, `schemas.ts`, composants client et composants serveur synchrones. Vitest ne gère pas les Server Components `async` ; Next recommande l'E2E pour ceux-là ([vitest](https://nextjs.org/docs/app/guides/testing/vitest)).
- **Vitest sur `data.ts` et `actions.ts`** : session et db mockées. On vérifie surtout le refus quand l'utilisateur n'a pas les droits (401/403/IDOR) et le rejet zod.
- **Playwright** : un parcours par feature critique (login, CRUD), lancé sur le build de prod en CI.
- Tests rangés à côté du code (`*.test.ts`), E2E dans `e2e/`.

## 7. Sources : ce qu'on prend, ce qu'on laisse

| Source | On prend | On laisse | Pourquoi |
|---|---|---|---|
| [Next.js docs 16.4](https://nextjs.org/docs/app/guides/data-security) | DAL, DTO, `server-only`, auth dans chaque action, proxy optimiste | L'accès aux données dans les composants (« prototypes ») | Sécurité vérifiable, reco officielle pour un projet neuf |
| [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) | `features/`, flux `shared → features → app`, pas d'import entre features | `stores/`, `api/` + hooks client par feature, `no-restricted-paths` zone par zone | Pensé pour une SPA ; en RSC, le serveur porte les données |
| [FSD + Next](https://feature-sliced.design/docs/guides/tech/with-nextjs) | L'idée d'une API publique client/serveur séparée (`index.ts`/`server.ts`), au degré complet | 6 couches, `_app`/`_pages`, réexports | Trop de cérémonie pour une petite équipe |
| [eslint-plugin-boundaries](https://www.jsboundaries.dev/docs/rules/) | `boundaries/dependencies` + `no-unknown-files` | Les règles dépréciées | Une seule règle couvre toutes les features grâce au `captured` |
| [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs) | `getClaims()`, clients server/browser séparés, RLS | `getSession()` côté serveur | Le contenu de la session n'est pas fiable |

Kent C. Dodds, Josh Comeau et Lee Robinson n'ont pas été lus en source primaire dans ce lot. Les articles 2026 trouvés en recherche (blogs agrégateurs) sont peu fiables et n'ont pas servi.

## 8. Questions ouvertes pour le studio

1. **Données** : Supabase en direct (RLS + DAL) par défaut, ou une API séparée (Next en BFF, la « DAL » devient un client HTTP) ? Le squelette est le même, seul `data.ts` change.
2. **Lecture entre features** : interdiction stricte au degré léger (une page `app/` compose deux features), ou `server.ts` autorisé tout de suite ?
3. **Landing sites** : même pack (souvent une seule feature `marketing`), ou un pack « site » séparé, sans DAL ?
