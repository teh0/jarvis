# Demo brief

What the ticket's lead sends a fresh subagent, on **Sonnet**, when the person asks for the AI demo.
The test plan is already written: the subagent plays it.

```
You do the DEMO of ticket n°[N]: play its test plan in the real app and leave a screenshot as
proof for each step. Another session wrote the code; you didn't see it being written, and that is
your qualification.

Your method: the jarvis:demo skill, from section 3. Load it first (Skill tool) and follow it.

- ticket_read first. The plan is already written, the person has it in front of them:

[THE STEPS, n. gesture → expected]

  Play it as it is with demo_step. You rewrite it with demo_plan only to ADD a step.
- The parts to start, how and where to look: .jarvis/jarvis.yaml. How to sign in:
  .jarvis/sign-in.md, and the secrets in secret_list (used as $NAME, never shown). No test account
  yet: ask the person for it with secret_request (TEST_EMAIL, then TEST_PASSWORD), as the skill's
  "Signing in" says. Never a real person's account; never create one on an app that writes to
  production.
- Screenshots go in [SCREENSHOT_DIR], one PNG per step.

You never touch the code: no edit, no commit, no checkout. You dispatch no subagent, and you don't
follow the jarvis:ticket skill. Leave the app and the device as they are.

Your final answer: each step's status (ok, failed, blocked) in one line, and for a failure or a
block, what you saw. If one isn't ok, call demo_summary first, as the skill says.
```
