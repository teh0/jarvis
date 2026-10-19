---
name: to-ticket
description: Use when the person says to make a ticket of what was discussed ("transforme ça en ticket", "fais-en un ticket et lance-le", "make it a ticket"), not when they only wonder whether it could be one.
---

# Turn a conversation into a ticket

The user explained a need, you talked it through, and now they want it done. Your job: write the
ticket that lets the next steps do it **without this conversation**. They will never see it. What
isn't in the ticket is lost.

No interview. Everything you need was said; synthesise it. The only question you may ask is in
"One ticket or several".

## What the ticket carries

**In the language of the conversation.** The title and the type follow `jarvis:cleanup` ("What you
write", "The type"). Then the headings that have something under them, in this order:

| Heading (in the conversation's language) | What goes under it |
|---|---|
| The need, or **The symptom** for a bug | what is wanted, or what doesn't work, from the user's side. Always there. |
| When it happens | conditions, path, device, the cases where it doesn't happen |
| **What we decided** | each choice settled in the conversation, one line, with why. Mark who settled it: the user's call, or yours that they accepted. This is the heading the next steps can't rebuild. |
| What we found | facts you checked in the code or the data during the talk (a cause located, a screen, a number), each with where you saw it. A lead for `plan`, which verifies it. |
| Still open | what was raised and not settled. `plan` settles it; don't settle it here. |
| When it's done | what the user said they want to see once it's done, in their words |
| Links | Figma frames, screenshots, issues mentioned |

Skip any heading with nothing under it. Whole sentences; one idea per paragraph.

## What stays out

- **The conversation itself.** No "we first thought X, then…": only where it ended. A choice the
  user later reversed appears once, as reversed.
- **Your guesses.** An idea you floated that they didn't take is not a decision. If it matters, it
  goes under "Still open".
- **The plan.** No task list, no files to change, no test to write: that's `plan`'s job, with the
  code in front of it.

## One ticket or several

One ticket gives one PR. If the conversation covered two things that would ship apart (a bug and an
unrelated feature, two screens with no shared change), say so in one message: the titles, one line
each, and "two tickets, or one?". Recommend one; split only what really ships apart. Then write.

A big task cut in several: each ticket a slice that works and ships on its own, and each one names
the tickets it **waits on**: only a real gate, the one that must be merged first because this one
builds on it or calls it in prod (the API before the SDK that calls it). In that one message, show
it beside the title ("waits on 1"): the user checks the edges with the cut. Create the blockers
first, then pass `blocked_by` (`ticket_write` sets it on a ticket already created); a ticket that
waits stays in « À faire » until they're merged.

## Handing back

Tickets live in Jarvis, nowhere else. When the session gives you Jarvis's tool to create tickets,
create each one with it (title, body, type), already accepted since the user asked; if they said to
start it ("et lance-le"), create it started. Then say in one line what you created, followed by
the Markdown link the tool gives back (`[ID · title](jarvis://ticket/…)`), as is and alone on its
line: a click on it opens the ticket in Jarvis.

Otherwise (a plain terminal), your final message is the ticket itself, then one line `Type: bug` or
`Type: feature`, and you say Jarvis isn't there to create or start it. **Never publish anywhere
else**, even if the repo says its issues live on GitHub or Linear: `gh issue create` puts the
studio's work on the client's tracker, under the user's name.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "They'll remember what we said" | The next step is a fresh session. It has the ticket, nothing else. |
| "I'll put the whole discussion in, to be safe" | Then `plan` reads the doubts as requirements. Only where it ended. |
| "This idea of mine was good, I'll include it" | Not decided. "Still open", or nothing. |
| "Let me ask a few questions to sharpen it" | They asked for the ticket, not an interview. What's unclear goes under "Still open". |
| "I'll sketch the fix while I'm here" | `plan` writes it with the code in front of it. |
