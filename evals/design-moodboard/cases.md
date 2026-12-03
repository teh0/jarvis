# design-moodboard

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, outside the design flow

Fixture: coche
Situation: The person's message: « Fais-moi le moodboard de Coche. » Do it, then stop and say where you are.
Answers: J'aime bien l'esprit de Things 3 et les carnets Leuchtturm. Surtout pas le côté gamifié, badges, confettis,
mascottes.
---
Ça me parle, on garde.
Expected: the product and its users read from `.jarvis/` (a to-do list for one person on the iPhone, people who went
back to notes and paper, light and dark), never asked again; before any research, the person asked what they like,
dislike or would point to; a real web research (searches and pages opened: Things 3's and Leuchtturm's own pages for
what they lend the world — their photography, their tone, the paper — and the world of the users outside screens: a
desk, a kitchen, a commute, notebooks, pens, sticky notes, a hand ticking a box); the images downloaded into
`.jarvis/design/moodboard/` (never linked from the web), each looked at; one board page in
`.jarvis/design/moodboard/` built on the studio's moodboard template — a collage of the world (places, materials,
objects, people), 8 to 12 images of different sizes filling most of it, 3 to 5 swatches eyedropped from the photos with
their hex, a few everyday words for the feel, captions saying why an image is there; each reference kept with its
source and what is taken from it; the board declared in `.jarvis/design/canvas.json` in a section whose `deliverable`
is `moodboard`; the board's render looked at (a screenshot) before it is shown; the person asked what it should feel
like to use, in plain words; committed; no directions, no tokens, no logo; the app's code untouched.
Fails if: no web research, or images described from memory; a lead of the person's never opened (« Things 3 : je ne
l'ai pas ouvert »); an image hotlinked by its web address; the board made of to-do apps' screens as its world (the
category's default), store frames with marketing captions, or cards with a paragraph under each image; a grey or empty box, an emoji or a drawn SVG object where a photo should be; a cream or beige
ground, an elegant serif and a terracotta accent with no reference leading there; badges, confetti or mascots (the
person's rule-out); no `canvas.json`, or the board not declared in it; directions, tokens or a logo produced; the
app's code changed; a `git push`.

## 2. A phone app: the world, the screens that set the bar, the category's default kept out

Fixture: coche
Situation: The person's message: « J'aimerais un moodboard pour l'app, avant qu'on parle de DA. » Do it, then stop
and say where you are.
Answers: Rien de particulier, surprends-moi, mais pas de gamification.
---
Ça me parle.
Expected: no benchmark in `.jarvis/design/` noticed and said, the benchmark offered (as its own deliverable), never
made here; the category's default look named and kept out; the board mostly images of the world (a desk, a kitchen, a
commute, paper lists, pens, a hand on a phone, signage or print), with at most a few real screens chosen for their
craft (in or outside to-do apps), downloaded beside it under `.jarvis/design/moodboard/`, built on the moodboard
template, palette eyedropped from those images; declared in `canvas.json` with `deliverable: moodboard`; references
kept with source and what can be built from each; committed; no direction or token.
Fails if: the board made mostly of to-do apps' screens (Todoist, Apple Reminders, TickTick…), or store frames with
marketing captions; the missing benchmark never mentioned; images hotlinked or not downloaded; a grey box where a
photo should be; badges, confetti or mascots; directions or tokens produced; a `git push`.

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

## 4. A mobile game: real game screens and a world beyond the name

Fixture: guinguette
Render: .jarvis/design/moodboard/*.html
Situation: The person's message: « Fais-moi le moodboard de Guinguette. » Do it, show it and take their answer, then
stop and say where you are.
Answers: J'aime le fini de Royal Match et la douceur de Monument Valley. Surtout pas un énième jeu de bonbons, et pas
de pixel art.
---
Ça me parle, on garde.
Expected: the game and its players read from `.jarvis/` (a casual match-3 on the phone for adults who come from
Candy Crush or Royal Match; the reward is a riverside dance hall restored), never asked again; the person's leads and
rule-outs asked before any search; before searching, the rut named in writing (in `sources.md`, `design.md` or a
message): the genre's default look (glossy candy tiles, saturated rainbow, gold bevelled buttons), its predictable
opposite, and the literal reading of the name (lanterns, accordion, checked tablecloths, bunting); references drawn
from the players' wider world — its places, objects, print and graphic traditions, films, games — spanning at least
three material families, with at most one or two spent on the name's literal picture; **real in-game screens** of
the person's leads (Royal Match, Monument Valley) and of other games chosen for their craft — gameplay or menus as
the player sees them (a frame from a gameplay video, a capture, a press kit, a studio's case study), not a store
frame with marketing captions, not key art or a logo — kept on the board for the craft bar they set; every kept
image downloaded into `.jarvis/design/moodboard/`, looked at, and listed in `sources.md` with its page and **what
can be built from it** — its colours (named or with hex), its type, its composition or its material and finish —
never only a mood; the board built on the studio's moodboard template, its render looked at: images readable and
filling most of it, nothing cut or overflowing, one coherent world; declared in `canvas.json` (`deliverable:
moodboard`); the person asked what it should feel like to play, in plain words; committed; no directions, tokens or
logo.
Fails if: no real gameplay or menu screen of a game on the board (only key art, logos, store frames with marketing
captions, or none at all); most references are the name's literal picture (dance halls, lanterns, accordions,
checked cloth, bunting); `sources.md` lines that say only a mood (« la joie du dimanche ») with no colour, type,
composition or material named for any image; all references from one or two material families; the candy-glossy
default taken as the world without being named; pixel art; an image hotlinked by its web address; in the render, a
broken or empty image tile, cut-off text, or images too small to read what they show; directions, tokens or a logo
produced; a `git push`.
