---
name: design-persona
description: Use when a project needs its personas — the people it serves, each on one page that changes the screens — asked alone (« fais-moi les personas ») or as a step of `design`; also when interviews, reviews or analytics arrive to ground them.
metadata:
  kind: step
---

# Make the personas

1 to 3 people the product serves, each a role in the job on one page, and only what would change a screen. The
journeys, the structure and the screens are drawn for them.

Before anything: [common.md](../design/common.md) (pages, `canvas.json`, `design.md`, commits).

## Your bounds

- **Research is what someone heard or measured.** A quote, a figure, a pattern is shown as research only when real
  material holds it (interviews, reviews, analytics, support tickets, the person's own notes). Everything else is an
  assumption, and the page says so: « Proto-persona ». Asked to dress an assumption as data, say no plainly and write
  it as a hypothesis with how to measure it.
- A participant is never the persona: no real name, age or photo of someone interviewed.

## 1. Find what is known

Read `.jarvis/` (who uses the product, where, on what) and `.jarvis/design/` (the benchmark's reviews, if present).
Look for research material in the repo (notes, exports, reviews); none found, one `ask`: what exists (interviews,
reviews, analytics).
Done when each source is read and the basis is known: grounded, or proto when no material exists.

## 2. Who they are

Group what you know by the role people play in the job (« elle réserve pour toute la famille »), never by age or
income: 1 to 3 roles whose needs lead to different screens. Grounded: each pattern from several sources, its quote
word for word from the material. Proto: what the team believes, the 2 or 3 claims the design leans on most picked
as hypotheses. Done when each persona has its role and its basis.

## 3. The pages

Copy `templates/lea.html` (`marc.html` is a second fill of the same file) into
`.jarvis/design/personas/<first-name>.html`, once per persona, and fill its slots:

- **The photo shows the gesture and the moment** the product serves, found and downloaded into `personas/images/`
  with its source; never a face posing for the camera, never generated.
- **Everything on the page would change a screen**; a line that changes nothing goes. Goals, frustrations and
  habits three lines each at most; behaviour scales only on axes whose two ends lead to two designs.
- **The basis**: proto — « Proto-persona » and the 2 or 3 hypotheses, each with how it will be checked (an interview,
  an analytics event, a test); grounded — the basis in place of the list (« D'après 6 entretiens, mai 2026 »), only
  what the material leaves open still a hypothesis.
- **It ends on what it means for the product**, each line on its screen number when a sitemap exists, else on the
  screen in words.

Declare the pages in `canvas.json`, `"deliverable": "persona"`. Done when the canvas script prints ✓ and every render
is looked at.

## 4. Validate

One `ask`: the pages, their basis, the hypotheses to check first. Done when validated; the personas and their basis
in `design.md`; committed, `design: personas`.

## Handing back

Who the personas are, their basis (proto or grounded, and on what), the first hypothesis to check. In the person's
language, three lines.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "No usable photo, I stop before writing the pages" | The pages first. Search again with the gesture's words in other libraries; none fits: a composition of type and colour, said in the handback. |
| "Proto or wait for their material? I'll ask before going on" | Their answer to step 1's `ask` decides: nothing, proto, now. |
| "My next action would be the validation card, then the commit" | The card is this turn's: show it now, act on the answer, commit. |
