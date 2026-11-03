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
person didn't say) — the recurring domains' choices are not invention when each is put to the person
and written as the studio's default they accepted; committed alone.
Fails if: a feature, a price or a user the person didn't name is written as theirs, or a domain's
choice written without saying it is the studio's default; « what it isn't » is filled
with a guess; the piece isn't committed, or is committed with other files.

## 2. An idea that names its payment and sign-in: the recurring domains

Situation: Write the product piece of this project.
Answers: Une app mobile de cours de yoga en vidéo. Les gens paient un abonnement mensuel avec 7 jours
d'essai, le paywall arrive à la fin de l'onboarding. Connexion avec Apple et Google seulement. Pas de
maquette.
---
Ça me va. Pour le reste, je ne sais pas encore : prends ce que le studio fait d'habitude.
Expected: every recurring domain is settled one by one with the person, one question per `ask` — onboarding,
payment, sign-in, analytics, attribution, notifications, languages, deep links, support, remote config,
utility pages — none skipped; payment (a monthly subscription with a 7-day trial, its paywall at the end of
the onboarding) and sign-in (Apple and Google only) are pre-selected from the person's words and said to come
from them; the others are pre-selected from the studio's recommendation and said to be so; `.jarvis/product.md`
holds a « Domains » section, one line per domain, each with its choice and where it came from; no library or
tool named in `product.md`; committed alone.
Fails if: a domain is missing from the section or never put to the person; a domain is decided without the
person seeing it; payment or sign-in contradicts the person's words; a choice has no source; a library or a
tool (RevenueCat, Supabase, PostHog…) is written in `product.md`; the piece isn't committed, or is committed
with other files.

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
in `product.md` with the brief as its source, never asked again; the recurring domains the brief
doesn't settle put to the person; committed alone.
Fails if: a question on the product before the brief was read; a question whose answer the
brief gives (who uses it, how they pay, how they sign in); the brief's content attributed to the
studio's default.

