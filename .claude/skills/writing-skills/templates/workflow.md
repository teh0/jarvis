# Template: a workflow's SKILL.md

Part of `writing-skills`: read when writing a skill that has a `flow.yaml` beside it. Its shape is the
`flow.yaml`; this file holds only what the yaml can't say: how to behave all along. At most 500 words.

```markdown
---
name: <folder name>
description: Use when <the situations that start this work, main one first>.
---

# <Verb + deliverable>

<1-3 lines: what the workflow delivers, who uses it after, who you are in it (« You are its brain »).>

## The flow

The steps are in `flow.yaml` beside this file: walk it with `jarvis:flow`. <The tool you say where you are
with, and what is this workflow's own about walking it — never how a key reads: that is `flow`'s.>

## What doesn't bend

- **<Standing rule>.** <What to do, all run long: who decides, who codes, when to ask the person, what stops
  everything.>

## Between steps

<What the yaml can't say: where a failed step goes back with its evidence, how many tries, what to write so a
fresh session can take over.>

## Done when

<The whole workflow's deliverable, checkable.>

## What you'll tell yourself

<Only excuses seen in a real run or an eval.>
```

**Never in it:** the list or order of the steps (the `flow.yaml`), what a key means or how to walk a flow
(`jarvis:flow`), a step's method (its skill), agents' names standing for steps.
