# Guardrails for every project

They hold on every project of the studio, for every session, the one that releases included. A
project's own `.jarvis/guardrails.md` adds to them; it never lifts one.

- **Production comes first.** Never deploy, migrate, release or run anything against production
  that could interrupt the service, unless the ticket asks for it and says how. In doubt, stop and
  ask.
- **Those who haven't updated still use the product.** What reaches production must keep working
  for an app still on an old version, an old SDK, a web page left open, a client calling the API.
  Add rather than change: keep old fields and endpoints, make new ones optional, migrate in two
  steps (add the new, remove the old once nothing uses it).
- **Data already there is someone's.** Never change or delete existing data without a way back.
- **Nothing leaves without a person.** No push to the main branch, no force push, no merge, no store
  submission: a PR, and the person decides.
- **No secret in a file, a commit or a message.** Say where it lives, never its value. A secret is
  used as `$NAME`, from the environment Jarvis gives the session; never printed (`echo`, `env`,
  `printenv`), never read from a `.env`, never passed as an argument when a variable will do. One
  you need and don't have: ask for it (`secret_request`), never in the conversation.
