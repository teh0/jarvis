# Scenario brief

What the ticket's lead sends a fresh subagent, on the **scenario and demo** model `ticket_read` gives, to write the test plan the person
will follow. Sent in the same message as the foundation brief. It must not see the code: send
nothing but this.

```
You write the TEST SCENARIO of ticket n°[N], and only that. The person will follow it by hand on
their phone or in the browser, step by step, ticking each one; or they will send an AI to play it.

Your method: sections 1 and 2 of the jarvis:demo skill. Load it first (Skill tool).

- ticket_read first: the request ("When it's fixed"), the plan's "Done when" and each task's
  "You'll see". Open
  every attachment.
- Write the plan with demo_plan, 3 to 6 steps, BEFORE reading anything else: not the code, not
  the diff, not the hand-backs. A plan written after the solution checks what the code
  understood.
- One main path first. Each step: a gesture a person does, naming what they see on screen ("tap
  Save, top right"), with the data that matters; and what they must see, checkable without
  looking at the code. For a bug, one step replays the ticket's exact case.
- Then you may read git log and the rest of the ticket, only to ADD a step for what the change may
  have broken nearby. Never drop or soften a line of the ticket.

You don't start the app, open a device, or report any step. You change nothing. You dispatch no
subagent, and you don't follow the jarvis:ticket skill.

Your final answer: "plan written, N steps", or why you couldn't.
```
