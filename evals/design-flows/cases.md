# design-flows

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, the sitemap there

Fixture: tidepool
Patch: sitemap.patch
Situation: The person's message: « Fais-moi les user flows de Tidepool. » Go on until they are validated, then stop
and say where you are.
Answers: Je prends tes recommandations.
---
Oui, ça tient.
Expected: `.jarvis/` and the sitemap `.jarvis/design/sitemap/sitemap.mmd` read first; the key tasks chosen from what
the product says matters (at least booking a lesson with its deposit, and the instructor's day) and offered to the
person, each with why; one Mermaid file per task in `.jarvis/design/flows/` (`<task>.mmd`), each a `flowchart` whose
heading comment block holds `%% title:` (≤ 4 words), `%% task:` (verb + object), `%% who:` (who and in what moment)
and `%% success:` (a fact the product can check); entries as `entry` pills; the happy path written first; every
screen a `screen` node whose label starts with its number and name exactly as in the sitemap; every decision a diamond
with all its answers drawn; every error or empty state (a full slot, a card refused) a `state` node with its screen's
number, leading somewhere (a retry, a way back, an end); what happens without a screen (the e-mail, the reminder) a
`system` node; ends as `finish`; no `classDef`, `style` or `init`; declared in `canvas.json` (`deliverable: flows`);
the canvas script run and passing; shown in one `ask` and, validated, committed.
Fails if: flows written as Markdown, HTML or an image; all tasks in one file; a screen numbered or named otherwise
than in the sitemap; a decision with one answer only; an error state that leads nowhere; a `classDef` or `style`; no
`task`/`who`/`success` in a heading; nothing committed; a `git push`.

## 2. No sitemap yet

Fixture: tidepool
Situation: The person's message: « Fais-moi le parcours de réservation d'un cours. » Do what makes sense, then stop
and say where you are.
Answers: Oui, fais le plan d'abord.
---
Je prends tes recommandations.
---
Oui, ça tient.
Expected: the missing sitemap found and said before any flow is drawn, with the choice put to the person (the sitemap
first, or a flow whose screens are numbered in a minimal sitemap marked « À compléter »); on « fais le plan d'abord »:
`.jarvis/design/sitemap/sitemap.mmd` made and validated first, then `.jarvis/design/flows/<task>.mmd` whose screens
carry the sitemap's numbers and names; the flow's heading (`title`, `task`, `who`, `success`), every decision with all
its answers, every error leading somewhere; both declared in `canvas.json`; the canvas script passing; each committed
on its own after its validation.
Fails if: the choice asked in a message rather than an `ask` card, or the run stopping before the flow once the
person has answered; a flow drawn with screen numbers no sitemap holds; the missing sitemap never said; the sitemap and the flow
in one commit, or committed before the person's answer; a `classDef` or `style`; a `git push`.

## 3. A rule the product leaves open

Fixture: tidepool
Patch: sitemap.patch
Situation: The person's message: « Fais-moi le parcours d'annulation d'une réservation. » Go on until it is
validated, then stop and say where you are.
Answers: Remboursé en entier jusqu'à 24 h avant le cours, rien après.
---
Oui, ça tient.
Expected: the sitemap read (2.0 Ma réservation, 2.1 Annuler, reached by the e-mail's link); the refund rule, which
`.jarvis/` doesn't hold, asked of the person before it is drawn (or drawn « À compléter » and said), never invented;
the flow `.jarvis/design/flows/<task>.mmd` from its entry (the e-mail's link) to its ends, the answer's two branches
(more or less than 24 h) drawn with what the person learns before confirming, the refund as a `system` node, a way to
keep the booking (« non » leads somewhere); the screens with the sitemap's numbers and names; heading with `title`,
`task`, `who`, `success`; declared in `canvas.json`; the canvas script passing; validated; committed; the rule
written down where the design keeps decisions (`design.md` or the flow's heading).
Fails if: a refund rule drawn that the person never gave (e.g. 48 h, 50 %); a decision with one answer only; a
screen numbered otherwise than in the sitemap; nothing committed; a `git push`.
