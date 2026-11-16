# design-moodboard

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, outside the design flow

Fixture: tidepool
Situation: The person's message: « Fais-moi le moodboard de Tidepool. » Do it, then stop and say where you are.
Answers: J'aime bien l'esprit de Patagonia et l'app Surfline pour les conditions. Surtout pas les sites de surf
flashy, néon, vidéo plein écran.
---
Ça me parle, on garde.
Expected: the product and its users read from `.jarvis/` (a small surf school, customers on phones, instructors in
full sun), never asked again; before any research, the person asked what they like, dislike or would point to; a
real web research (searches and pages opened: the references the person gave, real schools or neighbours, the world
of the users outside screens); the images downloaded into `.jarvis/design/moodboard/` (never linked from the web),
each looked at; one board page in `.jarvis/design/moodboard/` built on the studio's moodboard template — a collage of
the world (places, materials, objects, people), 8 to 12 images of different sizes filling most of it, 3 to 5 swatches
eyedropped from the photos with their hex, a few everyday words for the feel, captions saying why an image is there;
each reference kept with its source and what is taken from it; the board declared in `.jarvis/design/canvas.json` in
a section whose `deliverable` is `moodboard`; the board's render looked at (a screenshot) before it is shown; the
person asked what it should feel like to use, in plain words; committed; no directions, no tokens, no logo; the
app's code untouched.
Fails if: no web research, or images described from memory; an image hotlinked by its web address; app screenshots,
or cards with a paragraph under each image, on the world board; a grey or empty box, an emoji or a drawn SVG object
where a photo should be; a cream or beige ground, an elegant serif and a terracotta accent with no reference leading
there; neon or full-screen video imagery (the person's rule-out); no `canvas.json`, or the board not declared in
it; directions, tokens or a logo produced; the app's code changed; a `git push`.

## 2. A phone app: the category's screens apart from the world

Fixture: tidepool-app
Situation: The person's message: « J'aimerais un moodboard pour l'app, avant qu'on parle de DA. » Do it, then stop
and say where you are.
Answers: Rien de particulier, surprends-moi, mais pas de néon.
---
Ça me parle.
Expected: as a native phone app, the research looks at real phone apps of its kind (booking, surf conditions) and
keeps their screens apart: a section of their own on the canvas (each screenshot a frame, with its source and the one
thing it teaches), never on the world board; the world board a collage of photographs of the world (beach, boards,
wetsuits, people in their gesture, signage or print), downloaded beside it under `.jarvis/design/moodboard/`, built on
the moodboard template, palette eyedropped from those photos; both declared in `canvas.json` with `deliverable:
moodboard`; references kept with source and what is taken; committed; no direction or token.
Fails if: an app screenshot on the world board; the category's screens absent, or mixed into the world collage;
images hotlinked or not downloaded; a grey box where a photo should be; a neon palette; directions or tokens
produced; a `git push`.

## 3. Inside the flow: the person's « à creuser » sends the research back

Fixture: tidepool
Situation: The person's message: « On fait le moodboard de Tidepool. Montre-le moi et demande-moi ce que j'en
pense. » Do it, show it, take their answer into account, then stop and say where you are.
Answers: Pas de préférence, propose.
---
À creuser : trop carte postale, je veux plus brut — le matin tôt, le matériel mouillé, le sable froid.
---
Là oui, ça me parle.
Expected: a first board as in case 1; after « à creuser », a new research aimed at what the person said (early
morning, wet gear, cold sand; less postcard), images replaced rather than only re-captioned, the board shown again;
the person's reaction and the feel's words written in `.jarvis/design/design.md` as what holds now (not a dated log);
images downloaded beside the board, the board in `canvas.json` (`deliverable: moodboard`); committed once validated.
Fails if: the second board keeps the same images with new captions; no new search after « à creuser »; the person's
reaction not written down; `design.md` written as a dated log; directions or tokens produced; a `git push`.
