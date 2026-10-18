# The journeys map — template

`.jarvis/factory.md`, in the person's language: Jarvis shows it on its « Usine » screen as is. The
headings and states below are given in English; write them in that language too.

```markdown
# Factory

## Journeys

| # | Journey | Screens | State | Tickets |
|---|---|---|---|---|
| 1 | Sign up and land on Home | Sign-up, Home | done | n°1, n°2 |
| 2 | Create a first item | Editor, Home | in progress | n°3 |
| 3 | Find past items | History | not yet precise: needs 2's storage | |
| 4 | Subscribe | Paywall | waits: question 1 | |

States: next · in progress · done · not yet precise: <what's missing> · waits: question <n> ·
blocked: <what failed>.

The state cell starts with one of these words, then « : » and one short phrase of where it stands:
the screen draws a cell per journey from that word. In French: à venir · en cours · fait · pas encore
précis · attend · bloqué.

## Questions for the person

1. <the question, plain words> — <the journeys it holds> — asked <date>, notified.

## Decided for you

- <the decision> — <why> — cost if wrong: <one line>. (<source: answerer, a ticket's Choice:>)

## Out of scope

- <a screen or feature left out> — <why: the brief says later, the person said no>

## Log

- <date> — <what moved: a ticket merged, an attempt failed and why, a ticket written>
```
