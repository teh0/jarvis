---
name: flow
description: Use when a skill's steps are in a `flow.yaml` — before walking any workflow, and whenever you are unsure which step comes next or what one of its keys asks of you.
metadata:
  kind: know-how
---

# Walking a flow

A `flow.yaml` is a workflow's steps, the one source you walk and Jarvis's screen draws: the person
always sees where you are, and no step is decided in silence.

## The keys

A flow is one top step whose `steps` hold the others, in the file's order.

| Key | What it asks of you |
|---|---|
| `steps` | its own steps, in order: you are only ever in a step with none of its own |
| `steps: <skill>` | that skill's `flow.yaml`, plugged in: its steps are this step's own |
| `by` | who does it: `jarvis` (you), `human` (the person decides), or an agent of `agents/` |
| `uses` | the skills that say how: load each (`jarvis:<name>`) before its work |
| `next` | where it goes after; with choices (`{ oui: build, à revoir: understand }`), the answer picks |
| `when` | the condition it applies under; false, the step is passed |
| `each` | done once per item it names: list them all as you enter it, then say which one you're on |

No `next`: the step below. After the last step of a step holding steps: that step's `next`.

## The loop

1. **Read the flow**, and every `flow.yaml` a `steps: <skill>` plugs in. Done when you can name each
   step.
2. **Enter each step before its work**, by its path from the top (`product/domains`), with
   the tool your workflow names — without it (no Jarvis screen), in one line of your message. Done
   when the person can see the step.
3. **Do it**: its `uses` followed. `by: human`: a choice among options, `next` choices included, is
   a question card (`ask`, else your question tool); anything else a question in your message; you wait.
   Done when its skill says so, or the person answered.
4. **A step that doesn't apply** is entered all the same, then passed in one line saying why.
5. **Go where `next` leads.** A way back (« à revoir ») is entering that step again, the
   correction in hand. Done when the top step's last step is done and declared so (`done`): until
   then, the person's screen shows you at work.

## Red flags

| The thought | The reality |
|---|---|
| "Nothing to do in this step, no need to declare it" | The person follows the flow on screen: a step passed in silence is one they never saw decided. Enter it, one line why. |
| "I'll do the work, then declare the steps it covered" | They watch the screen while you work: a step declared after its work showed them the wrong place all along. Declare, then work. |
| "I'll declare the step that holds them, it's simpler" | You are never in a step that holds steps: declare the one you are in. |
