# Release

## Order
Database migrations, then the API, then the back-office and the app.

## Database
New files in `supabase/migrations/` are applied with `apply_migration` (MCP), after the yes on the
plan. Live when `list_migrations` shows them.

## API
`npm run deploy` in `backend/functions`. Live when the deploy prints the functions as updated.

## Back-office
A push to `main` under `web/` deploys it (`deploy-web.yml`). Live when the workflow is green.

## App
The tag `app-v<version>` from `app/pubspec.yaml`, pushed; Codemagic builds TestFlight and the Play
internal track. Live when both builds are green.
