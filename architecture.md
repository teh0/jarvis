# The studio's architecture, for every project

A heading, not a cage: follow it the way the stack does best. A project's `.jarvis/architecture.md`
says what it adds or does differently.

- **Domain-driven.** The project's domains and their ubiquitous language are in `.jarvis/glossary.md`.
  Name things with its words, the same in the ticket, the code and the tests; a new word goes in the
  glossary first. Code lives in the domain it belongs to; a domain doesn't reach into another's
  internals.
- **The domain at the centre.** Business rules depend on nothing: not the UI, not the database, not
  the network.
- **Code is filed by domain**: one folder per domain, holding what it needs (its screens, its logic,
  its data access); what several domains share goes to a common folder. Each part shows a **model
  domain** in its `AGENTS.md` (in `.jarvis/architecture.md` for a project of one part): a new one is
  filed the same way.
- **Deep modules.** Much behaviour behind a small interface; callers and tests go through it.
- **The outside at the edges.** Database, API, storage, third-party SDKs behind an interface, so the
  domain can be tested without them.
