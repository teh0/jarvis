# The studio's architecture, for every project

A heading, not a cage: follow it the way the stack does best. A project's `.jarvis/architecture.md`
says what it adds or does differently.

- **Domain-driven.** The project's domains and their ubiquitous language are in `.jarvis/glossary.md`.
  Name things with its words, the same in the ticket, the code and the tests; a new word goes in the
  glossary first. Code lives in the domain it belongs to; a domain doesn't reach into another's
  internals.
- **The domain at the centre.** Business rules depend on nothing: not the UI, not the database, not
  the network.
- **One folder per feature**, holding what that feature needs; what several share goes to a common
  folder.
- **Deep modules.** Much behaviour behind a small interface; callers and tests go through it.
- **The outside at the edges.** Database, API, storage, third-party SDKs behind an interface, so the
  domain can be tested without them.
