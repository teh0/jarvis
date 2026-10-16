# Architecture

<!-- What new code must follow across the whole repository, and why. Not a description of the code:
agents read the code. A part's own rules live in its folder's AGENTS.md (`part.md`), not here. A
project of one part: its rules and its model domain here, no map. When existing code breaks a rule,
new code still follows it; propose a ticket for the gap. This comment is for the writer: don't copy it. -->

## Parts

<!-- One line per AGENTS.md written for a part: the folder, what it is in a few words, when to read it.
A part with no rule of its own has no line. -->

- `<folder>/` — <what it is>. Before changing it, read `<folder>/AGENTS.md`.

## How the parts talk

<!-- What binds parts that don't share a file. Between parts that do (the SDKs), it's in theirs. -->

- <part> → <part>: <through what>. <Rule.> <Why.>

## Rules across parts

- <Rule.> <Why.>

<!-- Examples:
- A contract change (table, RPC, function) ships in one PR with every side that uses it. The schema
  is shared by the app and the back-office.
- One schema for every app: ADR 0001.
-->
