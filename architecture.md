# The studio's architecture, for every project

A heading, not a cage: follow it the way the stack does best. A project's `.jarvis/architecture.md`
says what it adds or does differently.

- **Speak the domain's language.** Name things with the words of the project's glossary (`GLOSSARY.md`
  or `CONTEXT.md`), the same in the ticket, the code and the tests. A new word goes in the glossary.
- **The domain at the centre.** Business rules depend on nothing: not the UI, not the database, not
  the network.
- **One folder per feature**, holding what that feature needs; what several share goes to a common
  folder.
- **Deep modules.** Much behaviour behind a small interface; callers and tests go through it.
- **The outside at the edges.** Database, API, storage, third-party SDKs behind an interface, so the
  domain can be tested without them.
