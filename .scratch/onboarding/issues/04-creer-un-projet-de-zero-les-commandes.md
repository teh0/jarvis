# Créer un projet de zéro : les commandes officielles et le dépôt GitHub

Type: research
Status: resolved
Blocked by:

## Question

Pour l'étape 0 : par stack du catalogue (Flutter, Next.js, NestJS, Supabase, Firebase), la commande
officielle qui pose un squelette sans IA (`flutter create`, `create-next-app`…), ses options
utiles et ce qu'elle laisse (dossiers, git initialisé ou non) ; comment poser un monorepo de
plusieurs stacks (pnpm workspaces, turbo, ou dossiers côte à côte) ; et `gh repo create` : dépôt
privé, dans une organisation (les-ignobles, ou celle d'un client), premier push. Ce qui demande une
connexion ou un compte (Supabase, Firebase) et ne peut pas se faire sans Theo.

## Answer

Recherche : branche `research/creer-un-projet-de-zero`, fichier `docs/recherche/creer-un-projet-de-zero.md`.

- **Sans IA, sans question, sans compte, en 0,3 à 5 s** : `flutter create --empty --org …`,
  `create-next-app --yes --skip-install --disable-git`, `nest new --package-manager pnpm --skip-git`,
  `supabase init`. Next et Nest créent un git dans leur dossier si on ne le coupe pas ; Next 16.4
  ajoute un `AGENTS.md` et un `pnpm-workspace.yaml` à remonter à la racine.
- **Sur la machine** : Nest CLI 12.0.8 plante sur Node 22.14 (la 11 marche) ; Supabase CLI en
  2.15.8 (2.120 sortie). Fixer les versions dans les commandes.
- **Firebase** : `firebase init` pose des questions même en non interactif ; l'atelier ne le lance
  pas. Créer le projet Firebase, `flutterfire configure`, créer et relier le projet Supabase en
  ligne : demandent Theo (un compte). Supabase en local : Docker suffit.
- **Monorepo** : `apps/*` pour les apps (Flutter dans `apps/mobile`, que pnpm ignore),
  `packages/*` pour le partagé, `pnpm-workspace.yaml` et `supabase/` à la racine, un seul git.
  Turborepo seulement à partir de deux apps JS.
- **GitHub** : `gh repo create Org/nom --private --source=. --push` après un premier commit ; Theo
  est admin de ses 10 organisations. Organisation d'un client sans accès : le client crée un dépôt
  vide, l'atelier y pousse.
- **Recommandation pour l'étape 0** : demander nom, stacks, organisation, identifiant Flutter ; un
  `git init`, les apps dans `apps/` (git coupé, sans installer), un `pnpm install` ; Firebase en
  case à cocher pour Theo ; le dépôt GitHub créé après sa confirmation.
