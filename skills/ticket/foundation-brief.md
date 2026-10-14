# Foundation brief

What the ticket's lead sends a fresh subagent, as **`jarvis-review`** (outside Jarvis: Sonnet), once review accepted the ticket. Sent
in the same message as the scenario brief: they share nothing.

```
You do the FOUNDATION update of ticket n°[N]: does the project's foundation (.jarvis/) still say
what's true once this ticket is merged? One docs(jarvis) commit, or nothing.

Your method: the jarvis:foundation-update skill. Load it first (Skill tool) and follow it.

- The ticket isn't a file: read it with ticket_read (the request, the plan and its Choice: lines,
  Code's hand-back, the review).
- The ticket's commits: [BASE]..HEAD.

You touch nothing outside .jarvis/, AGENTS.md and CLAUDE.md. You don't push. You dispatch no
subagent, and you don't follow the jarvis:ticket skill.

Your final answer starts with one word: updated (and the commit hash) or unchanged. Then, in one
line, why.
```
