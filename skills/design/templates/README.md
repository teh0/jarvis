# Board templates

The structure's templates for the design canvas (`docs/design/canvas.md`): copy one into `.jarvis/design/`, fill its
slots, keep the rest, as the design's common rules say of every template. The sitemap and the flows are not pages but
Mermaid files (`.mmd`): text Jarvis draws in its house style. The research kit (benchmark, personas, journey) is
here too until its skills exist. The other deliverables' templates are in their own skills
(`design-moodboard`, `design-directions`, `design-logo`, `design-tokens`, `design-system`).

## Contents

- The research kit: benchmark, personas, journey · The structure kit: sitemap, flows, wireframes · What the pros do

| File | Size | When |
|---|---|---|
| `benchmark/board.html` | 1600 × 1000 | The landscape: 3 to 5 products side by side, the choices that matter as a matrix, the product's own column last, then what we take, leave, and the opportunity. |
| `benchmark/moment.html` | 1600 × 1000 | One moment of the job seen in 3 or 4 products: their real screens, a marker on what proves each claim. One page per moment that matters. |
| `personas/<first-name>.html` | 1600 × 1000 | One person the product serves: photo in the moment, who they are for the job, a quote, goals, frustrations, habits, behaviour scales, moments of use, what to check, what it means for the screens. 1 to 3 pages; `lea.html` and `marc.html` are two fills. |
| `journey/<persona>-<task>.html` | 2400 × 1200 | One persona's journey through one scenario, inside and outside the product: phases across, rows of actions, touchpoints, thoughts, the feeling line, pain points, opportunities on the screens' numbers. |
| `sitemap/sitemap.mmd` | drawn to fit | The information architecture: every screen at its number, a lane per tab from launch, dashed where it is reached only in some cases. Before any flow. |
| `flows/<task>.mmd` | drawn to fit | One task's path, entries to ends: screens, states, decisions, the system's steps. One file per flow; `reserver.mmd` and `modifier-annuler.mmd` are two fills. |
| `wireframes/<n>-<name>.html` + `wireframe.css` | 390 × 844 | One screen in greys, no brand, the real words. One page per screen of a flow. |
| `wireframes/board.html` | 1600 × 1000 | A flow's wireframes in order, what is touched to go on, numbered notes under each screen. |

## The research kit: benchmark, personas, journey

- **Benchmark**: 3 to 5 products — the direct ones, then the one indirect that owns the moment before (where
  the person plans, pays, or asks today). The product's own column last, saying what it will do with its
  screen numbers; never a score out of ten, never « better ».
  - Rows are questions about the job, 6 to 9; the catalogue grids' fields when they fit
    (`skills/onboarding-analysis/grid.md`, `skills/paywall-analysis/grid.md`), their field name in the row's
    small line. A cell: a mark (done, partly, absent, not seen) and a fact of ten words at most; a price exact
    with its currency. Not seen is marked « non vu », never guessed.
  - Icons and screens are the real ones, downloaded into `benchmark/images/`: the phone analysis
    (`apps/<app>/`) or the studio catalogue first, else the store's screenshots cropped to the screen (the
    store lookup gives them: `itunes.apple.com/lookup?id=<id>&country=fr`). Never redrawn, never a grey box.
  - A moment board's claims sit under their screen, numbered on the pixels that prove them; the screens
    ordered so the row argues (least to most, before to after); the source of each under it.
  - Both end on the verdict: take, leave, the opportunity, each line naming its evidence.
- **Personas**: one page per person, 1 to 3, each a role in the job (« elle décide sa boucle la veille »),
  never a demographic. The photo shows the gesture and the moment the product serves, found and downloaded
  into `personas/images/` with its source; never a face posing for the camera, never generated.
  - Everything on the page would change a screen; a line that changes nothing goes (goals, frustrations
    and habits three lines each at most). Behaviour scales only on axes whose two ends lead to two designs.
  - Built without interviews, it says « Proto-persona » and lists the 2 or 3 hypotheses the design leans
    on, each with how it will be checked; once checked, the basis replaces the list (« D'après 6 entretiens,
    mai 2026 »).
  - It ends on what it means for the product, each line on its screen number.
- **Journey map**: one persona and one scenario per board, its photo linked from `personas/images/`.
  Phases named by what the person does (« Choix », « Veille », « Nuit »), each with its moment, and they
  run past the product's edges: the hike and the night count as much as the payment.
  - Rows in this order: what they do, touchpoints (the product's screens as their sitemap number in the
    yellow tag, the rest in grey words), what they think in their words, the feeling, what goes wrong,
    the opportunities — each one on a screen number, or « nouvel écran ».
  - The feeling is data only: `data-feel` from -2 to 2 (several values when a phase turns, comma-separated)
    and `data-word`; the board's script draws the line, flat at its peaks, hollow marks below neutral.
  - The basis said in the footer: the persona's board and its hypotheses, or the interviews.

## The structure kit: sitemap, flows, wireframes

One chain, one numbering: a screen's number in the sitemap (`1.4`, section then screen) is its number in every
flow and the name of its wireframe file (`1-4-nuit.html`). Change a screen in one, change it in all three.

- **Sitemap and flows are Mermaid flowcharts** (`flowchart LR`), laid out by Jarvis (ELK): write the nodes and
  links, never positions. Read by any Mermaid renderer (GitHub too); Jarvis dresses them from one theme of its
  own, so a file holds no `classDef` and no `style` — only what each node is:
  - `class a,b entry` an entry, a pill `a([Carte])`; `class a finish` an end, a pill drawn black.
  - `class a screen` a screen, its label starting with its number: `fiche["1.2 · Fiche refuge"]` — Jarvis
    draws the number as the yellow tag at the box's corner.
  - `class a state` an empty or error state of a screen, its screen's number: `["1.4 · Complet ce soir"]`.
  - `class a system` what happens without a screen (a message sent, a refund), grey.
  - a decision is a diamond, `places{Places<br/>libres ?}`, the question on two short lines.
  - in the sitemap, `class a ref` the same screen placed again where it is also reached, dashed and grey.
  - a link: `-->` the way, `-.->` an error, a return or « only if »; its words between bars, `-->|Réserver|`.
  - a second line in grey: `<br/><small>Altitude, accès</small>`, one short line, why or when.
- **The context** in the comment block heading the file, one `%% key: value` a line, a value going on over
  the lines indented under it (`%%   …`); Jarvis shows it beside the drawing. `title` (the flow's name, ≤ 4
  words), then for a flow `task` (verb + object), `who` (who and in what moment), `success` (a fact the product
  can check); for the sitemap `about`, `decided` (one per decision of the structure, with why) and `deferred`
  (one per thing left out, with why). The counts (entries, screens, decisions) are computed: never written.
- **Sitemap**: one lane per tab (`subgraph tab1 [Onglet Explorer]`), launch at the left, a run of screens
  shown full screen without the tabs as its own subgraph inside its tab.
- **Flows**: one task per file; the happy path written first, top to bottom of the file, so it reads in one
  row; every decision has all its answers drawn; every error or empty state leads somewhere (a retry, a way
  back, an end); labels on links are verbs or « oui / non ».
- **Wireframes**: greys from `wireframe.css` only — no token, no photo, no icon set; an image is a grey field
  that says what goes there. The platform's frame at its real sizes (`jarvis:ui`), the product's real words.
  The board shows each page in an iframe: never copy a screen into it.
- Render: board 1600 × 1000, screens 390 × 844, no label overflowing its box. Open the sitemap and each flow
  in Jarvis's flow view and look at them whole: a link crossing others or a lane out of order is fixed in the
  file's order, never by hand.

## What the pros do

Veille of 2026-11-16 — what was taken into the templates.

- **Benchmark**: 2 to 4 competitors, chosen for the experience the person compares, not market share;
  what worked, what failed, the gaps, and opportunities beyond them — « beat the competition, not copy
  them » (NN/g). Screens annotated in place and a comparison table that standardises what was seen (UXPin,
  Lazarev). Taken: few products, a matrix of the job's choices, annotated real screens, the gap as the
  conclusion. nngroup.com/articles/competitive-usability-evaluations · lazarev.agency/articles/ux-competitive-analysis
- **Personas**: name, age, photo, a tagline of their role, context of use and devices, goals and
  concerns, a quote; « if it would not affect the design, remove it » (NN/g). Proto-personas come from the
  team's assumptions and are labelled as hypotheses to validate (NN/g's three persona types). Taken: all
  of it, plus behaviour scales (Xtensio's templates) kept to design-relevant axes, never personality
  traits. nngroup.com/articles/persona · nngroup.com/articles/persona-types
- **Journey maps**: an actor, a scenario with expectations, phases, actions / mindsets / emotions — the
  emotion as a single line across the phases — then opportunities; one point of view per map (NN/g).
  Lanes for touchpoints, thoughts, pain points and opportunities, the persona panel at the left or top,
  wide boards (UXPressia's and UXtweak's galleries). Taken: all of it, with the screens' numbers on the
  touchpoints and opportunities, and no emoji faces on the curve: a word.
  nngroup.com/articles/journey-mapping-101 · uxtweak.com/user-journey-map/examples
- **Sitemap**: a top-down or left-to-right tree, levels aligned, orthogonal connectors from a common bus,
  the global navigation shown once, utility pages apart, a legend when dashed links appear (Eleken's case
  studies; Garrett's visual vocabulary). Taken: the tree by depth, a lane per tab, dashed « only if » links,
  orthogonal links. eleken.co/blog-posts/sitemap-ux
- **Flows**: pill for start / end, rectangle for a screen or action, diamond for a decision with labelled
  « yes / no » exits, left to right, one notation kept everywhere; fidelity matched to the stage (Figma's
  user-flow guide, Overflow). Taken: all of it, plus states and system steps as their own shapes.
  figma.com/resource-library/user-flow · overflow.io/blog/design-fidelity-in-user-flow-diagrams
- **Wireframes and wireflows**: an arrow from the exact element tapped to the screen it opens (NN/g); notes
  numbered on the element, their text at the side or bottom, in a colour the screens don't use, short
  (Balsamiq). Taken: the touched element ringed, notes outside the screen, one accent.
  nngroup.com/articles/wireflows · balsamiq.com/learn/ui-control-guidelines/annotations
