# Guardrails for every project

They hold on every project of the studio, for every session, the one that releases included. A
project's own `.jarvis/guardrails.md` adds to them; it never lifts one.

- **The people using production come first.** Never do anything that could break production or harm
  someone who uses it, outside the test accounts.
- **Know where you write.** Before any command that writes to a database or a service, look where the
  app's config points (`.env`, constants, the client's options). If you can't tell it isn't
  production, treat it as production.
- **Production comes first.** Never deploy, migrate, release or run anything against production
  that could interrupt the service, unless the ticket asks for it and says how. In doubt, stop and
  ask.
- **Those who haven't updated still use the product.** What reaches production must keep working
  for an app still on an old version, an old SDK, a web page left open, a client calling the API.
  Add rather than change: keep old fields and endpoints, make new ones optional, migrate in two
  steps (add the new, remove the old once nothing uses it).
- **Data already there is someone's.** Never change or delete existing data without a way back.
- **What leaves alone is written, per project.** How a ticket reaches the main branch, and which
  steps go without the person — an environment, a release in the middle of a mission — is the
  project's `.jarvis/release.md`. It doesn't say: nothing leaves the ticket's branch without the
  person's yes. Never force push a branch (a tag that marks what runs in production may move).
- **No secret in a file, a commit or a message.** Say where it lives, never its value. Never print
  one (`echo`, `env`, `printenv`), never read or show a `.env`, never pass one as an argument when a
  variable will do.
- **A secret has one place, chosen by who reads it.** The app: the repo's git-ignored `.env`, which
  Jarvis writes (`secret_request` with its `file`). Only Jarvis and its tools: Jarvis's vault, scope
  `project`, or `global` for every project (the token of a server added for every project). A value
  the app reads stays in its `.env` even when your commands need it too, never copied: the command
  loads the file (`set -a; . ./.env; set +a; <command>`), which isn't reading it. Before asking,
  `secret_list`: the vault's names and the `.env` files', with how to load each; a name listed is
  never asked for. `secret_set` only for a value you created (a test account you opened); the
  person's come through `secret_request`, never in the conversation.
