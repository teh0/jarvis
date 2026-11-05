# A revision

The same flow as any setup, the repo read first and `build` passed. At each piece's step, reread the
piece against today's code: one that holds, one line in your report; one that changed, ask, then
rewrite it.

## Versions

A foundation is written for a version of what Jarvis expects: `jarvis: <n>` in `.jarvis/jarvis.yaml`
(none written: 1). A revision for an older version goes through what changed since that version, and
only that:

- **v1** — the first foundations: the setup's pieces, `jarvis.yaml` listing the parts and their
  commands.
- **v2** — one piece, one skill (decision 025): rules, architecture, signing in and shipping are
  asked at the setup; what nobody knows is « À compléter ».
- **v3** — Jarvis learns (decision 026): no parts nor commands in `jarvis.yaml`, which keeps only
  `jarvis`, `repos` and `figma`; a secondary repository's rules live in the primary's foundation;
  `release.md` says how each secondary ships.
- **v4** — the setup follows its workflow (then `create-project` and `import-project`, one `foundation` flow since): `sign-in.md` becomes
  `test-accounts.md` (renamed, its content kept); a project with a backend gets `local.md`
  (`jarvis:foundation-local`); the recurring domains have their line in `product.md` and, for some,
  a detail file in `.jarvis/product/`; the repository laid out as `foundation-architecture`'s
  `guides/repository.md` says.

Changing what a foundation must hold means a new line here, the number in `templates/jarvis.yaml`
and Jarvis's `FOUNDATION_VERSION`, together.
