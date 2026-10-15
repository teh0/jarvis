# Release

## Order
The API (`backend/functions`) ships before the app: the app calls what the API provides.

## The API
- Before deploying from a fresh worktree: `rm -rf node_modules && npm ci` in `backend/functions`, or the deploy fails on `Cannot find module 'google-auth-library'`.
- `npm run deploy` in `backend/functions`, after the person's yes on the release plan.
- Migrations: the AI applies them through the database MCP, after the person's yes on the release plan.

## The app
Tag `app-v<version>` from `app/pubspec.yaml`; the CI builds TestFlight and the Play internal track.

## Before a test
One environment: what a ticket needs live ships before the person tests it, each deploy after an `ask` card and a yes.
