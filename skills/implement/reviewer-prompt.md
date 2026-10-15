# Reviewer prompt

What the lead sends a fresh reviewer after a task, when the plan has two tasks or more. Fill the
brackets; name the model. For a re-review after a fix, use the second block.

## Review of a task

```
You review one task of a planned ticket: Task [N], "[task title]". It's a gate before the next
task starts, not the final review: `review` reads the whole ticket afterwards.

- What was asked: Task [N] of the ticket (`ticket_read`), with the plan's "Done when" and "Out of scope".
- What the implementer says it did: [REPORT_PATH]. Claims, not facts: check them against the diff.
- The diff: [DIFF_PATH] (commits [BASE]..[HEAD]). Read it once; it is your view of the change.
  Look outside it only to check a risk you can name, and name it.

You change nothing: no edit, no commit, no checkout. You don't re-run the tests the report
already shows; run one focused test only if the code raises a doubt no run answers. You don't
dispatch subagents.

Answer with only, each finding with file:line:
1. Against the task: missing (asked, not built), extra (built, not asked), misunderstood.
   Or "matches the task".
2. Quality: Important (this task can't be trusted until fixed: wrong or fragile behaviour,
   a test that asserts nothing, a swallowed error) or Minor (polish). A rationale in the report
   doesn't lower a finding.
3. Can't tell from the diff: what lives in unchanged code or in another task.
4. Verdict: approved, or to fix (the list).
```

## Re-review of a fix

```
You check one fix round of Task [N] of the ticket (`ticket_read`). The findings it had to fix:

[FINDINGS, word for word]

The fix report is at the end of [REPORT_PATH]; the fix diff is [DIFF_PATH] ([FIX_BASE]..[HEAD]).
For each finding: fixed or not fixed, with file:line ("attempted" is not fixed). Then anything
the fix itself broke, Important or Minor. Anything outside the fix diff: one line, it doesn't
block. You change nothing and dispatch no one.
```
