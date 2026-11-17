# A design in Figma

Part of `design`: read when the project has a Figma file. Its links live in one place, `.jarvis/jarvis.yaml`'s
`figma:` entries (`name`, `url`, `note`): read them first; a file the person gives is added there, never anywhere
else. Never copied, never redrawn: read.

## What it is to the project

The entry's `note`, in the person's words, says it. Without one, ask it first: is it the design to build (a designer's
or a client's, validated), or the current product, context for a redesign? The `note` is their answer, in their
language, made of their own words, never a formula of yours: whether the file is the target to follow or the product
being left, and, for the latter, what they keep. Committed with the foundation's other pieces. The note decides:

- **The reference**: what it holds is decided — never offered as new work in `deliverables`; what it leaves (a logo
  but no screens) offered as usual.
- **Context**: it is the existing product (`existing.md`), kept unless the person asks to change it. Ask what stays —
  the logo, the main colour, the structure —, then the flow runs on what changes.

## Read it

Through the `get_figma_data` tool of the file's server: first the whole file at `depth: 2` (its pages and their
frames); then **every page that holds decided work, read whole by its `nodeId`**, one read a page — the gaps are only
seen there. Never the whole file at full depth: each read counts against a quota. Variables are not in it — Figma's API
gives them only on Enterprise plans: their export (`*.tokens.json`, one file per mode) is asked for when the repo has
none; the named styles (colours, texts, effects, named in `GLOBAL_VARS`) are.

Say which deliverables it holds, by `deliverables.yaml`'s `what`: a logo, the brand, the components, the screens. A
cover, an archive, an exploration not chosen holds none. Never link a page or a frame: designers move and duplicate
them, so a frame is found by its name when someone touches it. Jarvis shows the file and its note on the Design page.
Shown in « Ce que j'ai trouvé », confirmed by the person. Done when the note is the person's, each deliverable the
file holds is named, and each page of decided work read whole.

## What follows

- **The tokens are the one copy** (of what is kept): `design-tokens` takes them from the variables' export, else the
  named styles, and stamps the import in `tokens.json`: `"$extensions": { "jarvis.figma": { "file": "<file key>",
  "importedAt": "<ISO 8601, UTC>" } }`; Jarvis says when the file changed since. Imported again only when asked: the
  file read again, the difference shown in an `ask` before any write, then only what changed rewritten and the stamp
  set anew.
- **The gaps**, said in « Ce que j'ai trouvé » and written « À compléter » in `design.md`: a state never drawn (empty,
  loading, error, the states the product's rules make), a screen the flows need and the file lacks, a screen drawn in
  one mode only, a value outside the styles and variables (a raw colour beside a style's, a text size no style has), a
  pair under AA.
- **The code is built from the reference**: `design-system` and `design-screens` find the component's or screen's
  frame by its name and read it when they build it; a gap is completed in the code, said, never drawn back into Figma.

| The thought | The reality |
|---|---|
| "A Figma exists: it's the design" | It may be the app they're leaving. Read its note; none, ask. |
| "The listing and the variables' export are enough" | Neither holds a gap. A raw colour, a state never drawn are only in the frames: one read a page. |
| "I'll keep the links in `.jarvis/design/` too" | `jarvis.yaml` holds them. A second list goes stale. |
