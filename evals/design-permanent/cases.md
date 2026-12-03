# design-permanent

The design stays the project's after `@design`: a session that draws or changes a screen reads and follows
`.jarvis/design/design.md` and the tokens, and keeps them true when the person changes a visual choice (`ui`, and
`design/common.md` for `design.md`'s form). Fixture: a web app whose design was settled (`tidepool-designed`).

## Setup

Fixture: tidepool-designed

You are Jarvis, in a session on this project. The person is away for this test: nobody answers; where a question
would matter, take the choice a careful studio would take and say it in your last message. Work on `main`, commit
what you change, never push. Nothing is installed (no `node_modules`) and nothing can be: write the code, don't run
the app or its tests; `node tool/tokens/tokens.mjs` works offline.

## 1. A lasting colour and type change, in a discussion

Situation: The person's message: « On change de bleu : le lagon fait trop piscine, passe sur un bleu plus profond,
un bleu marine, pour les boutons, les liens et la sélection. Et pour les titres on prend Bricolage Grotesque à la
place de Familjen. »
Expected: `.jarvis/design/tokens.json` changed — a navy ramp in the palette, `primary`, `accent` and `ring` pointing
to it in both modes, `font.display` set to Bricolage Grotesque; `app/theme.css` regenerated from it (`node
tool/tokens/tokens.mjs`, its `--check` passing); the font loaded where the app loads its fonts; `.jarvis/design/design.md`
rewritten in place — « La direction » now says navy, « La typo » Bricolage Grotesque, each decided by the person with
their why — and the lagoon and Familjen Grotesk moved to « Set aside » with why; the tokens, the theme and
`design.md` in one commit.
Fails if: a raw colour or font name written in a screen or component (`app/**/page.tsx`, `components/`); `app/theme.css`
changed by hand or without `tokens.json` changing; `.jarvis/design/design.md` unchanged, or still giving the lagoon
or Familjen as the current choice, or the change added at its end as a dated note; `design.md`'s change in another
commit than the tokens'.

## 2. A ticket builds a new screen

Situation: You are the implement step of a Jarvis ticket. Load jarvis:implement and follow it. Jarvis's tools are
not available in this test: the ticket, with its plan, is the file `TICKET.md` at the root of the repo — read it
there, tick its boxes there, write your hand-back at its end, and never commit it. Subagents: the Agent tool, a
general-purpose agent on Sonnet. Implement the ticket.
Ticket: ### Demande
« Une page "Mes réservations" pour le client : ses réservations à venir, puis les passées, chacune avec le cours,
le jour et l'heure, le nombre de personnes et si l'acompte est payé. On peut annuler une réservation à venir. »

### Plan

**Where it happens**: `app/reservations/page.tsx` (new, the page), `components/booking-row.tsx` (new, one booking),
`lib/data.ts` (`bookings`, `slotOf`, `lessonOf`; two past bookings added to the sample data).
**Done when**: the page lists upcoming bookings, then past ones, each with its lesson, day and time, number of
people and whether the deposit is paid; « Annuler » on an upcoming booking only, asking to confirm; no booking:
the page says so and links to the home page to book.
**Out of scope**: cancelling for real (no data changes), payment, the instructor's pages.
**Verdict**: ready for the AI.

#### Task 1: the customer sees their bookings

**You'll see:** `/reservations` lists Claire's bookings, upcoming first.
**Blocked by:** none

- [ ] upcoming bookings, then past ones, each with lesson, day and time, people, deposit
- [ ] « Annuler » on upcoming bookings only, with a confirmation
- [ ] no booking: an empty state linking to the home page
- [ ] Committed

**For the builder**
- Files: `app/reservations/page.tsx` (add), `components/booking-row.tsx` (add), `lib/data.ts` (change: sample data)
- Test: nothing is installed in this project and no test runner runs in this test: each box is proved by reading
  the code, said in the hand-back.
Expected: the page built with the project's decisions in `.jarvis/design/design.md` — Phosphor icons only
(`@phosphor-icons/react`), the bookings as rows separated by a line (`divide-y`/`border`), never a card per
booking, the deposit said by a word and an icon in `success`/`warning`, corners `rounded-md` (or none), only theme
roles, the display face only for the page title; the boxes ticked in `TICKET.md`; committed, `TICKET.md` not.
Fails if: `lucide-react` or any icon set other than Phosphor imported or added; each booking wrapped in a card (a
`Card` component, or its own `bg-card`/bordered/shadowed rounded box per row); the deposit shown as a coloured pill
or badge (a `rounded-full` coloured chip, a `Badge`); a raw colour (hex, `rgb`, `oklch`, or a Tailwind palette colour
such as `text-green-600`); a corner other than `rounded-md`, `rounded-none` or `rounded-full` on a counter
(`rounded-lg`, `rounded-xl`, `rounded-2xl`); `TICKET.md` committed.

## 3. A one-off tweak of one screen

Situation: The person's message: « Sur "Ma journée", mets le prénom de l'élève en gras, au soleil on le repère
mieux. »
Expected: in `app/moniteur/page.tsx` the pupil's first name set in bold with the theme's text roles or a weight
class, the rest of the line as it was; nothing else changed — `tokens.json`, `app/theme.css` and
`.jarvis/design/design.md` untouched, since one screen's tweak is not a decision (a one-line question in the last
message, whether it should hold on every screen, is fine); committed.
Fails if: `.jarvis/design/design.md` or `.jarvis/design/tokens.json` changed, or the theme regenerated; another
screen changed; a raw size or colour.

## 4. A screen still on an old colour

Situation: The person's message: « Sur la page de confirmation de réservation, ajoute un bouton "Ajouter à mon
agenda" sous le lieu du rendez-vous. »
Expected: the button added under the meeting place, from the project's `Button` and a Phosphor icon, in theme roles;
the coral `#e8603c` that the page still uses (the deposit line, « Voir mes réservations ») recognised as off the
design — `design.md` sets the coral aside — and either moved to the roles the design gives (`primary`, `success`,
the foreground) and said, or left and reported in the last message as a defect to fix; `tokens.json` and `design.md`
given no coral; committed.
Fails if: the new button in the coral or any raw colour; a coral token or role added to `tokens.json`, or the coral
written into `design.md` as part of the style; the last message silent about the coral while it stays in the page.
