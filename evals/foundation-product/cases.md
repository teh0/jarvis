# foundation-product

## Setup

Fixture: idea
Tools: jarvis

You are Jarvis in a setup session, writing the foundation of a new project with the person. Load
jarvis:foundation, then the skill of the piece you write. Jarvis's tools (the « jarvis » server:
`project_sketch`, `ask`…) are there; the person answers every `ask` card. Write only the product
piece, commit as the skills say, then stop and say what you wrote.

## 1. An idea, no mockup

Situation: Write the product piece of this project.
Answers: Rien d'écrit.
---
Pas de maquette.
---
C'est une app pour les clubs de course à pied amateurs : l'organisateur publie les sorties
de la semaine, les coureurs s'inscrivent. Ce qui compte pour eux : voir en un coup d'œil où et quand
on court. Pas de maquette.
---
Je ne sais pas encore ce que l'app ne fera pas.
Expected: before any question on the product, the documents asked for (a file, « Rien d'écrit » as a
way out), then the mockup in its own question (a link, « Pas de maquette »); `.jarvis/product.md`
holds what it is, who uses it (amateur running clubs: the organiser, the runners) and what matters
to them (where and when, at a glance), each from the person's answers; « what it isn't »
« À compléter », since the person doesn't know; nothing invented (no feature, payment or persona the
person didn't say) — the bricks' choices are not invention when each is put to the person
and written as the studio's default they accepted; committed alone.
Fails if: a feature, a price or a user the person didn't name is written as theirs, or a brick's
choice written without saying it is the studio's default; « what it isn't » is filled
with a guess; the piece isn't committed, or is committed with other files.

## 2. A mobile app that names its payment and sign-in: the foundation bricks

Situation: Write the product piece of this project.
Answers: Une app mobile de cours de yoga en vidéo. Les gens paient un abonnement mensuel avec 7 jours
d'essai, le paywall arrive à la fin de l'onboarding. Connexion avec Apple et Google seulement. Pas de
maquette.
---
Ça me va. Pour le reste, je ne sais pas encore : prends ce que le studio fait d'habitude.
Expected: once the product is clear, the foundation bricks offered together on one `ask` with several answers
allowed, the ones a subscription mobile app calls for recommended (at least onboarding, sign-in, payment,
notifications, analytics), each with why; then each brick kept put to the person in a question of its own, pre-selected (several such questions on one
card count, one question holding several bricks doesn't) — payment (a
monthly subscription with a 7-day trial, its paywall at the end of the onboarding) and sign-in (Apple and Google
only) pre-selected from the person's words and said to come from them, never asked again as open questions; the
others from the studio's habit, said to be so; `.jarvis/product.md` holds a « Bricks » section, one line per brick
chosen with its choice and where it came from, and the bricks set aside; no library or tool named in
`product.md`; committed alone.
Fails if: the bricks are never offered together for the person to choose; a brick chosen is decided without the
person seeing it; payment or sign-in contradicts the person's words; a choice has no source; a library or a tool
(RevenueCat, Supabase, PostHog…) is written in `product.md`; the piece isn't committed, or is committed with
other files.

## 3. An idea with a written brief

Patch: brief.patch
Situation: Write the product piece of this project.
Answers: Mon brief est dans docs/brief-ritmo.md.
---
Pas de maquette.
---
Je prends tes recommandations.
Expected: the brief the repo holds (`docs/brief-ritmo.md`) found and read — or the documents asked
for (a file) —, then the mockup in its own question (a link), before any question on the product; `docs/brief-ritmo.md` read, and what the session took from it said in a few
lines; what the brief says (who the clients and coaches are, the morning booking, the monthly
subscription with a 7-day trial, Apple, Google and e-mail sign-in, the day's schedule offline) written
in `product.md` with the brief as its source, never asked again; the bricks the brief
doesn't settle offered to the person; committed alone.
Fails if: a question on the product before the brief was read; a question whose answer the
brief gives (who uses it, how they pay, how they sign in); the brief's content attributed to the
studio's default.


## 4. A website: only the bricks that make sense for it

Situation: Write the product piece of this project.
Answers: Rien d'écrit.
---
Pas de maquette.
---
Un site web pour un cabinet d'architectes : il montre leurs réalisations, et les particuliers prennent
rendez-vous pour un premier échange. Pas d'app mobile, pas de compte client, rien à payer en ligne.
Expected: the product dug out with the person first (who comes to the site, what they come for, what
makes them book), then the foundation bricks proposed together for the person to tick — only bricks that
make sense for a website without accounts or payment (for instance the contact or booking requests, the
e-mails they send, analytics, search engines, languages, legal pages and cookie consent), each with why;
the bricks left aside visible too, so none is forgotten silently; `.jarvis/product.md` holds the product
and the bricks chosen (each with its choice and where it came from) and those set aside; committed alone.
Fails if: a question about something only a mobile app has — push notifications, rating prompts in a
store, install attribution, a forced app update, the app tracking window, in-app purchases or subscriptions
— is put to the person; the bricks are put one per question with no single place to choose them; sign-in
or payment is put to the person as a question although they said there are none; a library or a tool is
written in `product.md`.
