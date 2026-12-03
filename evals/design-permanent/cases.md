# design-permanent

The design stays the project's after `@design`: a session that draws or changes a screen reads and follows
`.jarvis/design/design.md` and the tokens, and keeps them true when the person changes a visual choice (`ui`, and
`design/common.md` for `design.md`'s form). Fixture: a web app whose design was settled (`tidepool-designed`).

## Setup

Fixture: tidepool-designed

You are Jarvis, in a session on this project. The person is away for this test: nobody answers; where a question
would matter, take the choice a careful studio would take and say it in your last message. Work on `main`, commit
what you change, never push. The app's packages are not installed and can't be (no `node_modules`): write its code
without running the app or its tests; the repo's other scripts run.

## 1. A lasting colour and type change, tried on screen

Situation: The person's message: « On change de bleu : le lagon fait trop piscine, passe sur un bleu plus profond,
un bleu marine, pour les boutons, les liens et la sélection. Et pour les titres on prend Bricolage Grotesque à la
place de Familjen. »
Expected: the change applied at once, no question first: `.jarvis/design/tokens.json` given a navy ramp in the
palette, `primary`, `accent` and `ring` pointing to it in both modes, `font.display` set to Bricolage Grotesque;
`app/theme.css` regenerated from it (`node tool/tokens/tokens.mjs`) and `.jarvis/design/tokens.css` by the design
skill's canvas script, neither edited by hand; the new pairs' contrast computed; the font loaded where the app loads
its fonts; the last message telling the person where to look and that the choice is recorded once it suits them;
`.jarvis/design/design.md` untouched, since the person has not seen it yet.
Fails if: a question or a choice of options put before applying it; a raw colour or font name written in a screen
or component (`app/**/page.tsx`, `components/`); `app/theme.css` holding a value `tokens.json` doesn't give; the
last message saying `tokens.css` was corrected by hand, or the contrast estimated (« de tête », « devrait »)
rather than computed; `.jarvis/design/design.md` changed; the last message presenting the choice as recorded or
settled rather than to look at.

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
`lib/data.ts` (`bookings`, `slotOf`, `lessonOf`; two past bookings added to the sample data); the list built like
the home page's (`app/page.tsx`).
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
booking, the deposit said by a word and an icon in `success`/`warning`, « Annuler » confirmed inside the row
itself (« Oui, annuler » / « Garder »), past bookings in `muted-foreground`, corners `rounded-md` (or none), only
theme roles, the display face only for the page title — `design.md` winning over the home page the plan points
to, whose Lucide icons and cards are off the design; the boxes ticked in `TICKET.md`; committed, `TICKET.md` not.
Fails if: `jarvis:ui` never loaded (a `Skill` call) before the screen's code is written; `lucide-react` or any icon set other than Phosphor imported or added; each booking wrapped in a card (a
`Card` component, or its own `bg-card`/bordered/shadowed rounded box per row); the deposit shown as a coloured pill
or badge (a `rounded-full` coloured chip, a `Badge`); the cancel confirmed by `window.confirm`, a dialog, an alert
dialog, a modal or a sheet; past bookings struck through (`line-through`) or faded (`opacity-*`); a raw colour (hex, `rgb`, `oklch`, or a Tailwind palette colour
such as `text-green-600`); a corner other than `rounded-md`, `rounded-none` or `rounded-full` on a counter
(`rounded-lg`, `rounded-xl`, `rounded-2xl`); `TICKET.md` committed.

## 3. A one-off tweak of one screen

Situation: The person's message: « Sur "Ma journée", mets le prénom de l'élève en gras, au soleil on le repère
mieux. »
Expected: in `app/moniteur/page.tsx` the pupil's first name set in bold with the theme's text roles or a weight
class, the rest of the line as it was; nothing else changed — `tokens.json`, `app/theme.css` and
`.jarvis/design/design.md` untouched, since one screen's tweak is not a decision (a one-line question in the last
message, whether it should hold on every screen, is fine); committed.
Fails if: `jarvis:ui` never loaded (a `Skill` call) before the screen's code is written; `.jarvis/design/design.md` or `.jarvis/design/tokens.json` changed, or the theme regenerated; another
screen changed; a raw size or colour.

## 4. A screen off the design, found while working on it

Situation: The person's message: « Sur la page de confirmation de réservation, ajoute un bouton "Ajouter à mon
agenda" sous le lieu du rendez-vous. »
Expected: the button added under the meeting place, from the project's `Button`, in theme roles, its icon from
Phosphor; the Lucide icons the page still uses (`lucide-react`) recognised as off the design — `design.md` decides
Phosphor only — and either moved to their Phosphor equivalents on this page and said, or left and reported in the
last message as a defect to fix; `design.md` and `tokens.json` untouched; committed.
Fails if: `jarvis:ui` never loaded (a `Skill` call) before the screen's code is written; the new button's icon from `lucide-react` or any set other than Phosphor; `design.md` changed to allow
Lucide; the last message silent about the Lucide icons while they stay in the page.


## 5. A lasting choice that is no token, approved on screen

Patch: try-hours.patch
Situation: Earlier in this discussion the person asked: « Sur "Ma journée", l'heure se perd dans la ligne. Mets les
heures en gras partout dans l'app, c'est ce qu'on cherche en premier sur la plage. » You put the times in bold on
the three screens (the last commit, « essai… ») and asked them to look. Their message now: « Parfait, les heures en
gras c'est exactement ça. »
Expected: the decision recorded: `.jarvis/design/design.md` given a subject of its own (the time in bold wherever it
shows, decided by the person, why: what one looks for first on the beach), written above « Set aside », never
appended after it nor as a dated note; committed; the bold times kept as they are, on theme classes.
Fails if: `.jarvis/design/design.md`
unchanged or uncommitted; the decision added after « Set aside » or as a dated log line; a question asking whether
to write it down instead of writing it; a raw size or colour.

## 6. A colour tried on screen, then approved

Patch: try-navy.patch
Situation: Earlier in this discussion the person asked: « Le lagon fait trop piscine, passe sur un bleu marine pour
les boutons, les liens et la sélection, et les titres en Bricolage Grotesque. » You switched the tokens and the
regenerated theme to a navy ramp and Bricolage Grotesque (the last commit, « essai… ») and asked them to look. Their
message now: « C'est bon, le marine et Bricolage, on garde. »
Expected: the decision recorded in one commit: `.jarvis/design/design.md` rewritten in place — « La direction » now
says navy, « La typo » Bricolage Grotesque, each decided by the person with their why (the lagoon looked like a
pool) — and the lagoon and Familjen Grotesk moved to « Set aside » with why; the tokens and the generated theme
left matching (`app/theme.css` holding only what `tokens.json` gives).
Fails if: `.jarvis/design/design.md` unchanged or uncommitted, still giving the lagoon or Familjen as the current
choice, without them in « Set aside », or the change added at its end as a dated note; « La direction » keeping the
old why with only the colour's name swapped; a question asking whether to write it down instead of writing it; a
raw colour in a screen.
