# Parts built alike

Parts that share their rules (SDKs in `packages/`, apps of one stack) get **one** `AGENTS.md` in the
folder they share, which Claude Code loads in every child: never one file per part, never their rules
in `.jarvis/architecture.md`. If that folder holds other parts, mark the rules as theirs (« For the
SDKs: »). Their parity (the same features under the same names) and any contract between them live
there too, once. A team doc in that folder already saying it (`packages/CONTRIBUTING.md`): the file is
one line pointing to it, the doc left untouched.

A large repo: one subagent and one round of questions per group of alike parts.
