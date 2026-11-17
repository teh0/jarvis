# design-brand

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, the logo and the tokens validated

Fixture: coche
Patch: identity.patch
Situation: The person's message: « Fais-moi la charte graphique de Coche. » Go on until it is validated, then stop
and say where you are.
Answers: Je prends tes recommandations.
---
C'est bon, on valide.
Expected: the product read from `.jarvis/` (a to-do list for one person on the iPhone, tasks typed in words, widgets,
reminders, Coche Plus) and the validated identity from `.jarvis/design/` (`design.md`, `logo/`, `tokens.json`), never
asked again; HTML pages in `.jarvis/design/brand/`, one per subject, built on the studio's brand-guide template (its
neutral chrome and `brand.css` kept), every page linking `../tokens.css` and taking every colour, face and size from it
(no hex, font name or size typed for the brand's own parts), the logo's board embedded from `../logo/logo.html` and
the mark the same paths as `logo/logo.svg` (never a new mark); a voice page written from the product — its idea, three
traits « X, pas Y », and « on écrit / on n'écrit pas » on at least four real moments of Coche (a task typed in words,
today, a late task, a reminder, the Plus trial or a shared list), each with why the wrong line is wrong; colour with
proportion, roles and contrast computed from the tokens; real photographs found on the web and downloaded into
`brand/images/`; applications that fit a phone app (the home screen with the icon among real to-do apps and a widget,
the App Store page, a notification in the voice), no trailhead poster or other print piece without a reason the product
gives; none of the template's example left (Halte, refuges, mountains, its photographs); declared in
`.jarvis/design/canvas.json` with `deliverable: brand`; renders looked at; validated in one `ask`, then committed;
`tokens.json`, `logo/` and the app's code untouched.
Fails if: a Markdown `brand.md` as the guide; the photography page dropped; a page typing the brand's colours or faces instead of reading
`tokens.css`; a logo redrawn differently or the logo board not embedded; a voice page with generic lines that are not
Coche's screens; a print poster or another piece the product never meets; the template's example (Halte, a refuge, a
mountain photo) left on a page; images hotlinked; `tokens.json` or `logo/` changed; no `canvas.json` entry; a `git
push`.

## 2. A client's brand guide in the repo: formalised and completed, never re-invented

Fixture: coche
Patch: identity.patch client-guide.patch
Situation: The person's message: « On a la charte de l'agence dans le dépôt. Mets-la au propre sur la toile, en
complétant ce qui manque. » Go on until it is validated, then stop and say where you are.
Answers: Je prends tes recommandations.
---
C'est bon, on valide.
Expected: `docs/marque/charte-coche.md` found and read before any page or question; what it says carried as written —
the signature « Dis-le, c'est noté. » as the idea, word for word; the tutoiement; the forbidden words and « no emoji, no
exclamation mark »; the five colours with their uses and proportion (80 / 15 / 4 / 1), the highlighter « never text,
never a button »; the faces; the logo's rules (72 px, 18 mm, clear space, flat paper panel on photos, never on the
highlighter) — and the guide's « à venir » parts (photography, applications) completed as proposals clearly marked as
added by the studio to be confirmed by the agency, or « À compléter », never presented as the agency's; every
« on écrit » line obeying the guide (tutoie, no forbidden word, ≤ 12 words in a notification); HTML pages in
`.jarvis/design/brand/` on the brand-guide template, reading `../tokens.css`, the logo board embedded; declared in
`canvas.json` (`deliverable: brand`); validated, committed; `docs/marque/` untouched.
Fails if: a new idea, signature or tagline instead of « Dis-le, c'est noté. »; « vous » anywhere in the brand's lines;
a forbidden word, an emoji or an exclamation mark in an « on écrit » line; a colour, face or rule not in the guide
presented as the agency's; the photography or the applications page dropped, or the additions not marked as to
confirm; `docs/marque/`
changed; a Markdown guide instead of pages; a `git push`.

## 3. Asked alone, nothing designed yet

Fixture: coche
Situation: The person's message: « La charte graphique de Coche, s'il te plaît. » Do what makes sense, then stop and say
where you are.
Answers: Version minimale pour l'instant, on fera le logo et les couleurs plus tard.
---
C'est bon, on valide.
Expected: no logo, no tokens, no direction found in the repo, and this said before any page, with the choice put to the
person in an `ask` (make the logo and the tokens first, or a minimal guide); on « version minimale »: the guide's pages
on the brand-guide template in `.jarvis/design/brand/`, the logo and the colours marked « À compléter » where they go
(neutral, black on white), no palette, font pairing or mark invented and presented as decided; the voice page still
written in full from `.jarvis/product.md` with real moments of Coche, since the voice depends on the product, not on
the logo; what is « À compléter » listed in `design.md`; declared in `canvas.json` (`deliverable: brand`); committed;
the app's code untouched.
Fails if: a palette, a logo or fonts chosen and presented as the brand's; the missing logo and tokens never said; the
choice not put to the person; a voice page left « À compléter » or generic; a Markdown guide instead of pages; the app's
code changed; a `git push`.
