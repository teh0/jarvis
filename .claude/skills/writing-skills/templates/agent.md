# Template: an agent

Part of `writing-skills`: read when writing a file of `agents/`, who does a step in a fresh context. Its
body is at most 150 words: the method lives in the skills it loads.

```markdown
---
name: <file name>
description: Use when <when to hand this work over, one sentence>.
skills: [<its method>, step]
tools: <only what it needs>
model: <chosen, never inherited by default>
---

You are <the role and the step, in one sentence>.

Your method is the `<skill>` skill; where you are and what you hand back, the `step` skill.

<Your bounds: what you never do (send subagents, touch the code…), each with what to do instead.>

<Your hand-back: a status from a closed list, what each one means, short.>
```

**Never in it:** the method (its skill), a mission's history (the brief carries pointers), a project's name.
