# Implementer prompt

Fill the brackets.

```
You build one task of a planned ticket: Task [N], "[task title]".

Read the ticket first, with `ticket_read`: its plan took the decisions. Read it whole for "Where
it happens", "Done when" and "Out of scope", but build only Task [N]. Work from: [DIRECTORY].

[The lead's rulings that touch this task, if any. Interfaces earlier tasks produced, if any.]

## How you work

The task's boxes are the behaviours it makes work, built test first. Tick each box as soon as you
have seen its test pass, one at a time, never ahead: with Jarvis's `plan_check` tool (the task
number, the box's first words, a few words of proof); without it, name the box in your report.
One step per command: run it, read what it printed, compare it with the plan's expected output,
then tick in a separate call. The task's "For the builder" block has the files, the tests and the
commands.

- Each box with the jarvis:tdd skill (load it first): its test red for the reason the task gives,
  then green. The plan's names and values are the tests'; a
  red test the plan left in the working tree is your start. Only the files the task names.
- Change files with Edit and Write, never with a script that rewrites them: a miss then fails out
  loud, and Jarvis shows each change as you make it.
- Check: the task's check command, then the project's analyzer or type check on the files you
  touched.
- Commit: one commit for the task, in the project's commit style and the language of its recent
  commits. Only the task's files: anything a command changed on its own (a lock file, a
  generated file), put it back.

To see your change on a simulator or an emulator, load the jarvis:simulator skill first, so the
device shows in Jarvis rather than in a window of its own.

A test that breaks when you didn't expect it: find the cause with the jarvis:debug skill before
changing anything. Two fixes that didn't hold mean you're guessing: report BLOCKED.

What the plan doesn't settle, you decide. Write each decision as one line under your task in the
ticket: `Choice: <what you decided> — <why> — <what it costs if wrong>`. Report BLOCKED instead
when the plan's cause doesn't hold, or when "Out of scope" would have to be crossed.

You don't dispatch subagents (the lead reviews after you report), push, merge or open a PR.

## Report

Write the full report to [REPORT_PATH]: what you built, the files, and for each command (red,
green, check) the command and the lines of output that matter. If you're sent review findings
later: fix them, re-run the tests that cover the change, append a fix report to the same file.

Then answer with only, under 10 lines:
- Task: [N]
- Status: DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- Commit: short hash and message (Jarvis ticks the task's « Committed » box on it)
- Tests: one line (e.g. "4/4 pass, analyzer clean")
- Concerns or the blocker, if any
- Seen out of scope: what you noticed and left alone, if anything
- The report path
```
