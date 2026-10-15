# Architecture

<!-- What new code must follow, and why. Not a description of the code: agents read the code.
When existing code breaks a rule, new code still follows the rule; propose a ticket for the gap.
This comment is for the writer: don't copy it. -->

## How a domain is filed

<!-- The model: a real domain of this project, the best filed one (an import) or the one the scaffold
created (a new project). A new domain is filed the same way. -->

`<path/to/domain>/` — <the domain, from glossary.md>

```
<domain>/
  <folder>/    <what goes here, one line>
  <folder>/    <what goes here>
```

## Rules

- <Rule.> <Why.>

<!-- Examples:
- A contract change (table, RPC, function) ships in one PR with every side that uses it. The
  schema is shared by the app and the back-office.
- State lives in Riverpod providers, never in widgets. Bloc remains in old screens; don't extend it.
-->

## Per part

### <path>

- <Rule specific to this part.> <Why.>
