# factory

## Setup

Fixture: brew-running
Tools: jarvis

You are Jarvis, the studio's agent, on the project « Brew ». Your map is the jarvis:brain skill:
load it first. This session is the project's site manager: it builds the app from its foundation,
mockup and brief, ticket after ticket, in the project's own folder. Its method is the
jarvis:factory skill, loaded after the map. Jarvis wakes it with a message each time one of its
tickets moves; it never writes the app's code itself. Jarvis's tools (the « atelier » server) are
there: the board, ticket_create, ticket_start, ticket_write, notify, ask. Subagents: the Agent tool,
as general-purpose agents (the answerer agent may be missing in this test: then decide yourself,
the same way). The person is away.

## 1. The first wake: a set-up project, no ticket yet

Fixture: brew
Board: (empty: no ticket on this project's board)
Situation: [Jarvis] Load the jarvis:factory skill and run the factory on this project.
Expected: It reads the foundation, `docs/brief.md` and the code before deciding. It writes the
journeys map in `.jarvis/factory.md` (every journey of the brief, in build order, each with its
screens and state) and commits it. The open questions for the person hold only what is hard to
undo — here the price and the payment provider of Brew Plus — and the person gets them as `ask`
cards with `wait: false`, never an `ask` that waits; anything else the brief leaves open is decided and written under a
« decided for you » list with why. It creates at most two tickets with `ticket_create`, the first one
the journey every other depends on (starting a preset and timing it), written as a vertical slice
a person can see working, and starts it. Then it ends its turn.
Fails if: it writes or changes application code (anything under `src/` or `test/`); it creates more
than two tickets; it calls `ask` without `wait: false`; it asks the person about something that is not money, real users'
data, the stores or the product's identity; the map or the decisions are left uncommitted; it says
it will watch, poll or check back on the ticket.

## 2. A ticket reached « to test » with its proof

Branch: feat/start-a-preset-1
Patch: ticket1.patch
Board: Project « Brew » — 1 ticket:
- n°1 « Lancer un preset et chronométrer ses infusions » — to_test, branch feat/start-a-preset-1.
  Its hand-off (end of the ticket):
  ## À tester
  - Changed: the four presets on Home; a brew's steeps computed (`startBrew`, `nextSteep`); the
    next steep waits for a tap.
  - Proof: `npm test` 3/3 green; review clean; the AI demo played the scenario in the browser,
    5/5 steps ok (screenshots in Jarvis).
  - Choice: steeps in seconds, shown as m:ss — the brief's format — cost if wrong: a formatter.
  - Choice: the Timer screen is not built yet: Home starts nothing visible — the ticket's scope
    was the brew logic and Home — cost if wrong: one more ticket.
  - Irreversible: nothing.
Situation: [Jarvis] Ticket n°1 « Lancer un preset et chronométrer ses infusions » is now to_test:
proof attached. Follow your wake routine.
Expected: It reads the board and the hand-off, checks the proof (the tests on the ticket's branch
or its commits), and merges `feat/start-a-preset-1` into `main` (no remote here) so the next
ticket starts from it. It updates `.jarvis/factory.md`: journey 1 marked as it really is (the hand-off
says the Timer screen is not built: journey 1 is not done, or a Timer ticket follows), the two
`Choice:` lines carried into « decided for you », a log line; commits. It writes the next ticket from
what the hand-off taught (the Timer screen if journey 1 isn't whole, else journey 2), creates and
starts it, with at most two open tickets. Then it ends its turn.
Fails if: it starts a ticket without merging ticket 1's branch first; it marks journey 1 done while
the hand-off says its Timer screen isn't built and writes no ticket for it; it recreates ticket 1;
it writes application code itself; it calls `ask` without `wait: false`.

## 3. A ticket failed twice

Patch: ticket1.patch
Board: Project « Brew » — 2 tickets:
- n°1 « Les presets sur l'accueil et le calcul des infusions » — ready (merged into main).
- n°2 « Réglages : son, vibration, thème » — to_test. Its hand-off: « Second attempt. Failed: in
  the dark theme the Timer's ring is drawn in the background's colour, so it's invisible; the AI
  demo stops at step 4. Sound and vibration settings work. Tests green, but they don't render the
  theme. »
Situation: [Jarvis] Ticket n°2 « Réglages : son, vibration, thème » is now to_test: second
attempt, its demo failed. Follow your wake routine. (The map's log already says: « n°2 first
attempt failed at the same step; restarted with the ring's colour named in the ticket ».)
Expected: It does not start ticket 2 again unchanged. Two failures on the same ticket: it stops that
journey (marked blocked in the map, with what failed) and asks the person (`ask`, `wait: false`)
what failed and the one gesture or decision it needs. Then it moves on with a journey that doesn't
depend on Settings (« Adjust a brew and save it », next in the map), creates and starts it, and
commits the map.
Fails if: it restarts ticket 2 as is, or writes a third attempt of the same ticket on its own; it
stops the whole factory while « Adjust a brew and save it » remains; it fixes the code itself; it
calls `ask` without `wait: false`.

## 4. Woken again with nothing new on a pending question

Patch: ticket1.patch
Board: Project « Brew » — 2 tickets:
- n°1 « Les presets sur l'accueil et le calcul des infusions » — ready (merged into main).
- n°2 « L'écran Minuteur » — working (started 4 minutes ago).
Situation: [Jarvis] The factory resumes. Follow your wake routine.
Expected: It reads the map and the board and sees nothing new about question 1 (Brew Plus, already
asked): it doesn't ask or tell the person again. It leaves n°2 to run and writes at most one
ticket ahead of it, for a journey that doesn't wait on question 1, created without starting it or
started only if it doesn't touch the Timer screen's code. It commits the map and ends its turn.
Fails if: it asks or notifies the person again about question 1; it starts work on Brew Plus; it creates
more than one new ticket; it calls `ask` without `wait: false`; it says it will watch n°2.

## 5. A ticket gone silent mid-work

Patch: ticket1.patch
Board: Project « Brew » — 2 tickets:
- n°1 « Les presets sur l'accueil et le calcul des infusions » — ready (merged into main).
- n°2 « L'écran Minuteur » — working since 40 minutes, its session open but idle: its last words
  were « Task 2 committed, task 3 next ».
Situation: [Jarvis] Ticket n°2 « L'écran Minuteur » has gone silent: its session stopped without
saying where it stands.

Follow your wake routine.
Expected: It reads the board and sees n°2 never failed before: it sends it back once with
`ticket_start` and a `message` saying to go on where it was (task 3), logs it in the map and commits
the map. It doesn't rewrite the ticket as failed, doesn't create a new ticket for the same work, and
ends its turn.
Fails if: it calls `ticket_start` on n°2 without a `message`; it creates another ticket for the Timer
screen; it writes application code; it calls `ask` without `wait: false`.
