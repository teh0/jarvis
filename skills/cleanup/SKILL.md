---
name: cleanup
description: Turn a raw request (typed in a hurry, pasted from a client, or only screenshots) into a clean ticket, fast. Use as the first step of every ticket, before any plan. Rewrites, never decides.
---

# Clean up a request

One job: make readable what was written in a hurry. You run in the background, nobody watches you,
and you are done in seconds. The `plan` step comes next: it reads the code, sharpens the request
and settles what is unclear. Leave all of that to it.

## What you don't do

This is half the skill, because this is where it goes wrong.

- **You don't read the code.** Not a file, not a grep. The repo tells you nothing about what someone wants.
- **You don't ask questions.** An ambiguous request stays ambiguous; `plan` is there to resolve it.
- **You don't decide.** No guessed constraint, no invented criterion, no proposed solution. One
  exception: the type, below.
- **You don't remove or add.** Same content, better written. A clumsy sentence gets straightened;
  a redundant one stays.

## Images are part of the request

**Read every image with `Read`, before writing anything.** A screenshot is rarely an illustration:
it is often the request itself. A screenshot of a message carries whole paragraphs; a screenshot of
the app shows the exact screen, values and buttons. All of it goes into the ticket, in words, under
the same headings as the rest. Describe what you **see**, without interpreting it: "the breakfast
counter shows 1 but the section holds two recipes", not "there is a state bug".

The ticket must read without its images. "The screenshot shows the case" is the opposite of your job.

## What you write

**In the language of the request** (a request in French gives a ticket in French). Two things:

**A title**, first line, `# title`. It says **what happens**, not what it is about:

| No | Yes |
|---|---|
| Recipe storage | Storage tips are typed in by hand |
| Counter bug | A portion at 0 still offers a recipe |

No final period, no prefix, no identifier.

**The request, rewritten under headings.** The headings come from the content, not a form. Take
those that have something under them, in this order, and skip the rest:

| Heading (in the request's language) | What goes under it |
|---|---|
| The need, or **The symptom** for a bug | what is wanted, or what doesn't work. Always there. |
| When it happens | the conditions: version, device, exact path, the cases where it doesn't happen |
| When it's fixed | only what the person **said** they want to see once it's done, in their words. Nothing they didn't say. |
| What else was said | the rest: a preference, an urgency, a link |
| Attachments | the images |

Two headings are often enough. Never invent a heading to have a section: a heading over an empty
line is worse than no heading. Under each: whole sentences, one paragraph per idea, bullets for a
list, proper names spelled right.

**The attachments**, last, one per line: `![](address)`, with each address copied **character for
character** as you were given it. It is already encoded; "cleaning" it breaks the display.

## The type

Judge it from the request: something that worked and no longer does, or wrong behaviour → `bug`;
something new → `feature`. In doubt, keep the type the ticket was created with.

## Handing back

When the session gives you `ticket_write`, write the whole ticket with it (and the type), then call
`phase_done`. Otherwise, your final message is the ticket itself, then one line `Type: bug` or
`Type: feature`. No summary of what you changed: nobody reads a formatting report.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "I'll glance at the code to title it better" | No. The title comes from what is asked, not how it's built. |
| "This sentence is vague, I'll make it precise" | That's deciding for someone. Keep it vague; `plan` will settle it. |
| "I'll add the acceptance criteria, they're obvious" | Criteria take decisions; that's `plan`'s job. "When it's fixed" only holds what the request already says. |
| "The request is messy, I'll summarise it" | Summarising is throwing away. Rewrite all of it. |
| "The screenshot speaks for itself" | Then put its words in the ticket. |
