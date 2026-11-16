# A diagram deliverable

Part of `design`, and read by every `design-<id>` skill whose deliverable is a Mermaid diagram (the sitemap, the
flows) before writing one: how the file is written so Jarvis draws it in its flow view, and any Mermaid renderer
(GitHub too) still reads it.

## The file

- **A Mermaid flowchart**, `.mmd`, `flowchart LR`, laid out by Jarvis (ELK): write the nodes and links, never
  positions. The order of the file is the order of the drawing: a link crossing others or a lane out of order is
  fixed by reordering the file.
- **Only what each node is**, never how it looks: no `classDef`, no `style`, no `linkStyle`, no `init` directive —
  Jarvis dresses every diagram from one theme of its own. A node's kind is its class:
  - `class a,b entry` where people come in, a pill `a([Carte])`; `class a finish` an end, a pill.
  - `class a screen` a screen, its label starting with its number and name: `fiche["1.2 · Fiche refuge"]` — the
    number is drawn as a tag at the box's corner.
  - `class a state` an empty or error state of a screen, with its screen's number: `["1.4 · Complet ce soir"]`.
  - `class a system` what happens without a screen (a message sent, a refund).
  - `class a ref` the same screen placed again where it is also reached.
  - a decision is a diamond, `places{Places<br/>libres ?}`, the question on two short lines.
- **Links**: `-->` the way; `-.->` an error, a return or « only if »; their words between bars, `-->|Réserver|`.
- **A second line**, one short line on why or when: `<br/><small>Altitude, accès</small>`.
- **The context**, the comment block heading the file: one `%% key: value` a line, a value going on over the lines
  indented under it (`%%   …`); Jarvis shows it beside the drawing. `title` first (≤ 4 words); each deliverable's
  skill names its other keys. The counts (entries, screens, decisions) are computed: never written.

## The check

You can't open Jarvis's flow view: the design canvas script is your view. It reads every `.mmd` with Mermaid's own
parser (else checks its brackets), refuses a look written in the file, and checks each screen's number against the
sitemap. Done when it prints ✓.
