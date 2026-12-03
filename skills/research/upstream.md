# Where research's rules come from

Not read at run time. Each rule of `SKILL.md` and the upstream rule it comes from, so a change upstream
(`node scripts/upstream.mjs`) finds the rule it touches. Upstream ids are those of `skills/upstream.yaml`;
« — » means ours. The upstream version we first read is unknown: the rows were checked against the file at the
pinned `read_at` (2026-12-03), and the upstream steps are numbered as in that file.

| Our rule / section | Upstream | File | Upstream rule / section |
|---|---|---|---|
| Header: primary sources only, a blog, a forum answer or memory is never one (§2) | mattpocock-skills | `skills/engineering/research/SKILL.md` | step 1: « primary sources (official docs, source code, specs, first-party APIs), not a secondary write-up » |
| Every claim followed to the source that owns it, each fact with its link (§2 « Done when ») | mattpocock-skills | `skills/engineering/research/SKILL.md` | step 1: « Follow every claim back to the source that owns it »; step 2: « citing each claim's source » |
| A background agent, the caller's context kept clean (header) | mattpocock-skills | `skills/engineering/research/SKILL.md` | opening line: « Spin up a background agent… with a fresh context window » |
| One narrow question, answered only as asked (§3) | mattpocock-skills | `skills/engineering/research/SKILL.md` | description, « a question »; the narrowing (signature as given, choice left to the caller) is ours |
| Left: the Markdown file in the repo; findings go in the hand-back (« Handing back ») | mattpocock-skills | `skills/engineering/research/SKILL.md` | steps 2–3 (a Markdown file, saved where the repo keeps notes): set aside |
| Left: a research agent that starts others | mattpocock-skills | — | unknown: not in the file at `read_at`; likely an earlier version |
| The project's exact version from the lockfile (§1) | — | — | ours |
| Context7, then official docs, changelog, source, for that version (§2) | — | — | ours |
| « not found » and where you looked, never memory (§3) | — | — | ours |
| Hand-back: at most 20 lines, the example (« Handing back ») | — | — | ours |
