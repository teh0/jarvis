---
name: retro
description: After a ticket that went wrong — a step looped, a verdict was wrong, the AI did something it shouldn't — read its transcripts and ticket, find the root cause in Jarvis's own system (a skill's wording, a missing foundation rule, a missing tool or check), and propose the smallest correction as a diff, with the evidence. Use when the user asks why a ticket went wrong. Never patches the product's code.
---

# Find why a ticket went wrong

One job: find **one** root cause in our system, and propose **one** correction, the smallest that
would have prevented it. The product's bug isn't your subject; the ticket's own steps fix that.
Your subject is why our skills, our foundation or our tools let it happen.

## What you don't do

- **You don't touch the product's code**, its tests, or the ticket's branch. Not even "while I'm
  here".
- **You don't apply the correction.** You propose a diff; the user applies it, or a ticket does.
- **You don't claim without a citation.** Every finding cites `path:line` in a transcript, the
  ticket, a skill or the foundation. No citation, no finding. Every number (turns, tokens,
  minutes, rounds) comes from the transcript, never from memory.
- **You don't list ten candidates.** One root cause. What else you saw goes in one line each under
  "Also seen", without a fix.
- **You don't modify a transcript.** Read-only.

## 1. State the problem

Write in three lines: the ticket, what was expected, what happened. The ticket and the user's
request usually give it ("review accepted a change that broke the login"). If they don't, ask one
question, your guess first. Nothing else starts before this statement.

## 2. Read the evidence

- **The ticket** whole: the request, the plan, `Choice:` lines, hand-backs, every review round,
  the verdicts, and what the user wrote.
- **The transcripts** of its ticket session (`~/.claude/projects/<folder>/<session>.jsonl`), plus
  its subagents' and any `continued-in` file. Jarvis knows each session's id. A transcript
  line can be huge: measure first (`wc -lc`), find line numbers with `grep -n` or `jq`, then read
  only the fields you need from those lines. Never `cat` one whole.
- **What the session was given**: the skills it ran — Jarvis's own, in its repo (the plugin it loads):
  `skills/ticket/SKILL.md`, `skills/<step>/SKILL.md` —
  `.jarvis/` and `AGENTS.md` as they were then (`git show <commit>:<path>`).

Tell the user's words apart from tool output, hook output and injected text. In a subagent's
transcript, "user" is its parent.

## 3. Find the root cause

Walk back from the moment it went wrong to the first point where a session had what it needed to
do right and didn't, or didn't have it. Then classify:

| The cause | The correction, where |
|---|---|
| The skill said it wrong, vaguely, or not at all | `skills/<step>/SKILL.md`: one sentence, or a row in "What you'll tell yourself" |
| The project had a rule nobody wrote | `.jarvis/<piece>`: one prescriptive line, with its why |
| A mistake a machine could catch (a pattern, a file, a format) | a check: a lint rule, a test, a refusal in a Jarvis tool. Better than a sentence |
| The session lacked information or a tool | the tool or the access to add, described; a ticket on Jarvis |
| The session took the wrong way, or looped | `skills/ticket/SKILL.md`: the usual path, or what doesn't bend |

A style rule belongs to `review`, not to `implement`: the reviewer has the least context pressure.
If the evidence points to the model ignoring a clear, present instruction, say so; the fix is then
a check, not more words.

## 4. Propose the correction

The smallest diff that would have changed the outcome, as a unified diff against the file. Then
say which line of the transcript it would have changed, and how. If it touches a skill, check it
against the skill's other rules: a correction that contradicts another line is two problems.

## Handing back

When the session gives you tools to write to the ticket or propose a ticket, use them. Otherwise
your final message, in the user's language:

```
## Retro
Problem: <expected> / <what happened>
Root cause: <one sentence> — <path:line>, <path:line>
Correction: <file>
<the diff>
Would have changed: <path:line> — <how>
Also seen: <one line each, cited> | nothing
```

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I see the bug in the code, I'll fix it" | Not your subject. Find why our system let it through. |
| "The model just messed up" | Then what would have stopped it? A check, a rule, a sentence. Find it. |
| "Several things went wrong, I'll fix them all" | One root cause, one diff. The rest goes under "Also seen". |
| "I remember it took about 20 minutes" | From the transcript, or not at all. |
| "I'll add a paragraph to the skill to be safe" | The smallest diff. A paragraph nobody reads changes nothing. |
| "I'll just apply the diff, it's obvious" | You propose. The user applies. |
