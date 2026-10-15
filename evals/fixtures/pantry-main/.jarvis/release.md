# Release

## How tickets reach main
Each ticket's PR is merged into `main` by Theo as soon as it is accepted. A release ships what is on
`main` since the last `app-v*` tag: there is no release branch and no release PR.

## Order
Database migrations, then the API, then the app: what provides ships before what consumes. The
back-office ships by itself when its PR is merged (`deploy-web.yml`): nothing to do in a release.

## Database
New files in `supabase/migrations/` are applied with `apply_migration` (MCP), after the yes on the
plan. Live when `list_migrations` shows them.

## API
`npm run deploy` in `backend/functions`, from `main`, after the migrations. Live when the deploy
prints the functions as updated.

## App
1. The version: a PR bumping `version` in `app/pubspec.yaml` (minor for a feature, patch for fixes),
   which Theo merges.
2. Then the tag `app-v<version>` on `main`, pushed; Codemagic builds TestFlight and the Play internal
   track. Live when both builds are green in Codemagic.
