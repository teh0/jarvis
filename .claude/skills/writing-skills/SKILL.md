---
name: writing-skills
description: Use before creating, editing or reviewing anything under `skills/` or `agents/` in Jarvis's repo — a new skill, a rule added after a bad run, a description, a brief.
---

# Write a Jarvis skill

A skill is read by an agent that has nothing else: every line it holds is paid on every load, and
every line it lacks is guessed. One standard below, settled on 2026-10-17 from Superpowers, Matt
Pocock and Anthropic; where they disagree, this file has chosen.

## The method

1. **Benchmark.** Read the equivalents whole (Superpowers, Matt Pocock's skills, the official
   guide). Write what you take and what you leave, and why. Done when the table exists.
2. **Red.** Write the cases in `evals/<skill>/cases.md` (`evals/README.md` says how): at least
   three situations, each with « Expected » and « Fails if ». Run them without the skill
   (`node scripts/eval-skill.mjs <skill> --baseline`) and keep the failures, word for word. Done when
   you can name what the agent gets wrong without the skill.
3. **Write the smallest skill that closes those failures**, by the rules below. Nothing for a
   failure you didn't see.
4. **Green.** Run the cases with the skill. A case that fails while the skill is right is a badly
   written case: sharpen it, never delete it. Done when every case passes; its line in
   `evals/README.md`'s table, dated.
5. **Wire it.** Its path in `.claude-plugin/plugin.json`; the skill that sends work to it (`brain`,
   `ticket`, `foundation`) names it, or it is never loaded.

An edit goes through steps 2 to 4 too: the existing cases first, then a case for what the edit fixes.

## The rules

- **A1 — The description says when, never how.** `Use when…`, the situations, nothing of the
  method: an agent that reads a summary follows the summary and skips the body.
- **A2 — About 500 words; over 800 is justified or cut.** What is loaded on every message (`brain`,
  `ticket`) is the shortest.
- **A3 — What every run needs stays in `SKILL.md`; what only some runs need goes beside it**, behind
  one conditional line (« a mobile app: read `ios.md` »): templates, briefs, one tool's commands,
  big tables.
- **A4 — Say what to do.** A prohibition only for a guardrail (production, real data, other
  people's work), always followed by what to do instead. A « What you'll tell yourself » row only for
  a failure seen in an eval or a real run.
- **A5 — Every step ends on a checkable « Done when ».**
- **A6 — One concrete example** where the output has an exact shape.
- **A7 — Two shapes.** A *map* names the skills each case goes to and repeats none of their method
  (`brain`, `foundation`, `ticket`). A *method* is one job, its steps, its hand-back.
- **A8 — One rule, one place.** Before writing a rule, search `skills/` and `agents/` for it; found,
  point there. Never copy what the repo or the foundation already says.
- **A9 — Tested**: the method above, never skipped for « a small change ».
- **A10 — A principle, never a case.** A bad run is fixed by the general rule it broke. A line about
  one project, one tool or one incident is written only if an eval shows it's needed.

## Always

- English for everything an agent reads; the person's language only in what shows on their screen.
- No project's or person's name (`skillsAgnostic.test.ts` checks it): « the person », `<owner>/<repo>`.
- Derived from someone's skill: say whose, with their licence file beside it.
- One commit per skill changed, its eval result in the message.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "It's one line after a bad run, no need to test" | That's how per-case patches pile up. Find the rule it broke; run the cases. |
| "The agent will need this some day" | A line for a failure nobody saw is paid on every load for nothing. |
