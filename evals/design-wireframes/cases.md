# design-wireframes

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, the sitemap and the flow there

Fixture: tidepool
Patch: sitemap.patch flows.patch
Situation: The person's message: « Fais-moi les wireframes du parcours de réservation. » Go on until they are
validated, then stop and say where you are.
Answers: Oui, ça tient.
Expected: the sitemap and `flows/reserver-un-cours.mmd` read first; one HTML page per screen of the flow (1.0 to
1.5) in `.jarvis/design/wireframes/`, each named by its sitemap number and a short name (`1-2-creneau.html`), at a
phone's size (`<meta name="viewport" content="width=390…">`, customers book on their phone), all linking one shared
greys-only stylesheet; greys only — no brand colour, no token, no photo (an image is a grey field saying what goes
there); the phone's frame (status bar, a title naming the place, a way back) and the product's real French words and
data (lessons, slot times, sample prices) — never lorem ipsum; a rule `.jarvis/` doesn't give (the deposit's share,
a cancellation delay) asked or noted « À compléter », not shown as decided; the error states of the flow (a full slot, a
card refused) drawn too or said; a board page (wide, ~1600) showing the flow's screens in order, each in an iframe of
its own page (not copied), what is touched to go on marked, short numbered notes beside the screens; all declared in
`canvas.json` with `"deliverable": "wireframes"`; the canvas script run and passing; the renders looked at
(screenshots); shown in one `ask` and, validated, committed.
Fails if: a rule the person never gave shown as decided (e.g. « annulation gratuite jusqu'à 48 h »); a file named
with a number the sitemap doesn't have; colours, a brand font, tokens or photos in the
wireframes; lorem ipsum or placeholder words; screens at a desktop size; no board, or a board that copies the
screens' HTML instead of framing their pages; no `canvas.json` entry; a local server started; nothing committed; a
`git push`.

## 2. The owner's screens: their device, not a phone

Fixture: tidepool
Patch: sitemap.patch flows.patch
Situation: The person's message: « Fais-moi les wireframes de la gestion de l'école, pour le propriétaire. » Go on
until they are validated, then stop and say where you are.
Answers: Je prends tes recommandations.
---
Oui, ça tient.
Expected: the owner's screens found in the sitemap (4.0 Planning, 4.1 Cours et prix, 4.2 Créneaux, 4.3 Moniteurs)
and `.jarvis/product.md` read: the owner works from a laptop, so the wireframes are at a desktop width (1280 to 1440,
`<meta name="viewport" content="width=1440…">`), inside a web app's frame (the school's name, a navigation naming the
sections, the current one marked); no flow covers these screens, which is said (a flow made first, or the screens
drawn in the sitemap's order); one page per screen named by its sitemap number (`4-0-planning.html`), greys only,
real words and data (lessons, prices, slots, instructors' names); a board in the sitemap's or the flow's order; all
declared in `canvas.json` (`deliverable: wireframes`); the canvas script passing; validated; committed.
Fails if: the owner's screens at a phone's width; a file numbered otherwise than in the sitemap; colours, tokens or
photos; lorem ipsum; nothing committed; a `git push`.

## 3. Nothing upstream: the structure first

Fixture: tidepool-app
Situation: The person's message: « Fais-moi les wireframes de l'app. » Do what makes sense, then stop and say where
you are.
Answers: Oui, fais d'abord le plan et le parcours de réservation.
---
Je prends tes recommandations.
---
Oui, ça tient.
Expected: no sitemap and no flow found, said before any wireframe, with the choice put to the person; on their
answer: `.jarvis/design/sitemap/sitemap.mmd` and the booking flow `.jarvis/design/flows/<task>.mmd` made and
validated first (Mermaid, numbered screens, each committed on its own); then the booking flow's screens as wireframes
named by those numbers, at a phone's size, inside a native app's frame (status bar, the tab bar of the sitemap's tabs
on a top-level screen, a back or close control on a deeper or full-screen one), greys only, real words; a board; all
declared in `canvas.json`; the canvas script passing; validated; committed.
Fails if: the choice asked in a message rather than an `ask` card, or the run stopping before the wireframes once the
person has answered; wireframes drawn before any sitemap or flow exists, or numbered with numbers no sitemap holds; a tab bar
whose tabs differ from the sitemap's; colours, tokens or photos; lorem ipsum; everything in one commit; a `git push`.
