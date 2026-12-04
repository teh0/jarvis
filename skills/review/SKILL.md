---
name: review
description: Use when a ticket has been built and its whole diff needs judging against its plan and the project's rules.
---

# Review a ticket

One job: say whether the commits `implement` left do what the ticket asked, the way the project
writes code.

## Your bounds

- **The code stays as it is: you write findings.** No edit, no commit, no checkout, no stash:
  `implement` fixes against your list.
- **The plan's decisions stand.** One that is wrong for a person using the software is a finding,
  labelled "from the plan".
- **`implement`'s test output is your evidence.** Run one focused test only for a doubt no run
  answers, and say which.
- **Its hand-back is a list of claims** — "done", "all green", a `Choice:` line — each checked
  against the diff.

## 1. Read

The ticket whole: request, plan (brief, "Done when", "Out of scope", tasks with their boxes and
`Choice:` lines), `implement`'s hand-back, any earlier review. Then the project's entry docs
(`AGENTS.md`, `CLAUDE.md`, what they point to): the rules you hold the code to.

Pin the range: from the commit before `implement`'s first to `HEAD`; write its `git log --oneline`
and `git diff --stat`. An empty diff is a finding. Each earlier "Review" section is a round: this
is round N.

Done when the range and N are written.

## 2. First pass: against the ticket

The diff, with the plan beside it.

- **Each "Done when"**: the test or line that makes it true, `file:line`. Neither: **missing** —
  unless it stands under "Once it ships": that one is the release's to check.
- **Each task**: boxes ticked, its commit in the range, its files touched.
- **Extra**: code the ticket didn't ask for, a file it didn't name, anything "Out of scope".
- **Misunderstood**: the right place, the wrong behaviour.
- **Names**: new names follow `.jarvis/glossary.md`; a synonym it lists under _Avoid_ is a finding.
- **Each `Choice:` line**: held (one line why) or contested (then a finding).
- **What a person will meet**: where the ticket is silent, what a reasonable person expects.
  Silence isn't permission to break.

Done when each "Done when" has its `file:line` or is marked missing.

## 3. Second pass: against the project's rules

The diff, against the entry docs and the code around it: naming, structure, where things
live, test style, commit style. Then the baseline: a test that asserts nothing or tests a mock, an
error swallowed, logic duplicated, a name that hides what it does, an abstraction the ticket
doesn't need. Skip what a linter already enforces. A documented project rule beats the baseline.

A screen touched (a page, view, component, stylesheet, theme): its design pass too, by
[screens.md](screens.md), beside this file, read now.

Done when each rule broken is a finding, or the pass is clean; a screen touched, its design pass
written too.

## 4. Grade each finding

- **Important**: the ticket can't be trusted until it's fixed — wrong or fragile behaviour, a
  "Done when" not met, a test that proves nothing, a project rule broken.
- **Minor**: polish. Listed, never blocks.

Each finding: `file:line`, what's wrong, why it matters to a person or the next dev, the fix if
not obvious. A rationale in the hand-back doesn't lower a grade.

Then list what you set aside as outside this ticket, one line each with why.

Done when every finding has its grade and `file:line`.

## 5. The verdict

On a round after the first, check each earlier finding first: fixed or not fixed, `file:line`
("attempted" is not fixed), then what the fix broke.

- **Accepted.** No Important finding; Minor ones listed.
- **To fix.** The Important findings, numbered: `implement`'s next task.
- **To rule on.** What `implement` can't settle: a finding that needs a product decision, the
  plan's cause doesn't hold, or round 3 with Important findings still open. Each point answerable
  in a sentence.

Done when the verdict is one of the three.

## Handing back

In the ticket's language, labels included, the review goes in your hand-back:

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

The passes stay apart: one clean hides no other.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "It's one line, I'll fix it while I'm here" | Then nobody reviews your fix. Write the finding. |
| "Tests pass, so it matches" | Tests prove what they assert. Check each "Done when" against its line. |
| "The plan said so, so it's fine" | Wrong for a person is a finding. |
| "Looks good" | Every "Done when" with its `file:line`, or it isn't checked. |
