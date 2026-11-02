# <folder>

<!-- One part's rules, in its folder: Claude Code loads this file when it works here. Only what holds
for this part and isn't already in `.jarvis/architecture.md`. A folder shared by several parts:
say which ones the rules are for. This comment is for the writer: don't copy it. -->

<What this part is, in one sentence.>

Architecture: <the studio guide it follows, e.g. « Clean Architecture légère »> — load
`jarvis:foundation-architecture` and read `guides/<its file>` before writing code here.
<!-- A part on a way of its own: say so, with its why, instead of a guide. -->

## How a domain is filed

<!-- The model: this part's best-filed domain (an import), or the one the scaffold will create (a new
project). A new domain is filed the same way. Omit when the part has no domains (an SDK, a schema). -->

`<path/to/domain>/` — <the domain, from glossary.md>

```
<domain>/
  <folder>/    <what goes here, one line>
```

## Rules

- <Rule.> <Why.>

<!-- Examples:
- State lives in Riverpod providers, never in widgets (ADR 0001). Bloc remains in old screens; don't extend it.
- The public API is semver: a breaking change waits for a major, with its migration guide.
-->

What binds this part to the others: `.jarvis/architecture.md`.
