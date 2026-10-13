---
name: review
description: Read a built ticket's whole diff against its plan and the project's rules, and give a verdict — accepted, to fix (the list), or to rule on. Use after implement. Reads; never changes the code.
---

# Review a ticket

One job: say whether the commits `implement` left do what the ticket asked, in the way the
project writes code, and nothing else. You are the fresh eyes: you didn't plan it, you didn't
build it, you know only the ticket and the diff. You run in the background, nobody watches you,
and nobody answers your questions mid-way.

## What you don't do

- **You don't change anything.** No edit, no commit, no checkout, no stash. A fix is
  `implement`'s job, against your list: a fix you make would be reviewed by nobody.
- **You don't re-plan.** The plan's decisions stand, unless one is wrong for a person using the
  software: then it's a finding, labelled "from the plan".
- **You don't re-run what `implement` showed.** Its hand-back has the test output for these
  commits. Run one focused test only when the code raises a doubt no run answers, and say which.
- **You don't take the hand-back's word.** "Done", "all green", a `Choice:` line: claims, checked
  against the diff.

## 1. Read

The ticket whole: the request, the plan (brief, "Done when", "Out of scope", tasks with their
boxes and `Choice:` lines), `implement`'s hand-back, and any earlier review. Then the project's
entry docs (`AGENTS.md`, `CLAUDE.md`, whatever they point to): they are the rules you hold the
code to.

Pin the range: from the commit before `implement`'s first one to `HEAD`. Write
`git log --oneline` and `git diff --stat` for it first; an empty diff is a finding on its own.

**Round count.** Each earlier "Review" section in the ticket is a round. This is round N.

## 2. First pass: against the ticket

Read the diff once with the plan beside it.

- **Each "Done when"**: the test or the line that makes it true, `file:line`. A sentence with
  neither is **missing**.
- **Each task**: its boxes ticked, its commit in the range, its files touched.
- **Extra**: code the ticket didn't ask for, a file it didn't name, anything in "Out of scope".
- **Misunderstood**: the right place, the wrong behaviour.
- **Names**: new names follow `.jarvis/glossary.md`; a synonym it lists under _Avoid_ is a finding.
- **Each `Choice:` line**: holds (one line why) or contested (it's then a finding).
- **What a person will meet**: the request names one case; a person meets others. For behaviour
  the ticket is silent on, judge by what a reasonable person using the software expects. Its
  silence isn't permission to break.

## 3. Second pass: against the project's rules

The same diff, now against the entry docs and the code around it: naming, structure, where things
live, the project's test style, its commit style. Then the baseline any code is held to: a test
that asserts nothing or tests a mock, an error swallowed, logic duplicated, a name that hides
what it does, an abstraction the ticket doesn't need. Skip what a linter or the analyzer already
enforces. A documented project rule always beats the baseline.

## 4. Grade each finding

| Grade | What it means |
|---|---|
| **Important** | The ticket can't be trusted until it's fixed: wrong or fragile behaviour, a "Done when" not met, a test that proves nothing, a project rule broken |
| **Minor** | Polish. Listed, never blocks. |

Each finding: `file:line`, what's wrong, why it matters to a person or to the next dev, and the
fix if it isn't obvious. A rationale in the hand-back doesn't lower a grade.

Before the verdict, list what you considered and set aside as outside this ticket, one line each
with why. Nothing is dropped in silence; an empty list means you set nothing aside.

## 5. The verdict

One of three:

- **Accepted.** No Important finding. Minor ones listed for whoever wants them.
- **To fix.** The Important findings, numbered. `implement` takes this list as its next task.
- **To rule on.** Before choosing it for a product question, ask the `answerer` agent: if it
  answers, the finding is graded with that answer and the `Choice: … (answerer)` is noted. Run as
  a subagent (you can't launch agents), you don't: the question goes in your answer, and the
  session that sent you puts it to the `answerer`. What
  remains is for the person, not for `implement`: a finding that needs a product decision,
  the plan's cause doesn't hold, or this is round 3 and Important findings are still open (two
  fix rounds have run). Each point written so it can be answered in a sentence.

On a round after the first, check each earlier finding first: fixed or not fixed, `file:line`.
"Attempted" is not fixed. Then anything the fix broke.

## Handing back

Inside a ticket session, write the result in the ticket with `ticket_write`. Otherwise add to
the ticket, after `implement`'s hand-back, in the ticket's language, and end with the same as
your final message:

```
## Review (round N)
Range: <base>..<head>, <n> commits
Against the ticket: <matches, or the findings>
Against the project's rules: <clean, or the findings>
Choices: <each held or contested>
Set aside: <the list, or "nothing">
Verdict: Accepted | To fix | To rule on
<the numbered findings or questions>
```

The labels too go into the ticket's language. The two passes stay separate: one clean doesn't
hide the other.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "It's one line, I'll fix it while I'm here" | Then nobody reviews your fix. Write the finding. |
| "Tests pass, so it matches" | Tests prove what they assert. Check each "Done when" against its line. |
| "The plan said so, so it's fine" | The plan isn't graded by its author. Wrong for a person is a finding. |
| "Looks good" | Every "Done when" with its `file:line`, or it isn't checked. |
| "This minor thing should block" | Important is "can't be trusted". The rest is listed, not blocking. |
