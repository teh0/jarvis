---
name: writing-skills
description: Use before creating, editing or reviewing anything under `skills/` or `agents/` in Jarvis's repo — a workflow, a step's method, a know-how, a reference file, an agent, a flow.yaml, a rule added after a bad run.
---

# Write a Jarvis skill

A skill is read by an agent that has nothing else: every line it holds is paid on every load, every line it
lacks is guessed. This standard was rewritten on 2026-11-02 from Anthropic's skill-authoring guide and
engineering posts, Superpowers, Matt Pocock, Simon Willison, HumanLayer, Hamel Husain and Armin Ronacher;
each rule's source is in `docs/recherche/rediger-des-skills.md`. Where they disagree, this file has chosen.

## Six kinds, one template each

Every file is of one kind and follows its template, beside this file. The conformance test
(`apps/atelier/src/main/skillsConformance.test.ts`) checks it.

| Kind | What it is | How it's known | Template |
|---|---|---|---|
| **Workflow** | a skill whose steps are a `flow.yaml`; its `SKILL.md` holds conduct only | a `flow.yaml` beside it | [workflow.md](templates/workflow.md) |
| **Step** | the method of one step, one deliverable | `metadata: { kind: step }` | [step.md](templates/step.md) |
| **Know-how** | a discipline or technique taken during any step (tdd, debug) | `metadata: { kind: know-how }` | [know-how.md](templates/know-how.md) |
| **Reference** | a file beside a skill, read only when its line says so (a domain, a template) | any `.md` other than `SKILL.md` in a skill's folder | [reference.md](templates/reference.md) |
| **Agent** | who does a step in a fresh context | a file of `agents/` | [agent.md](templates/agent.md) |
| **Flow** | a workflow's shape (docs/manifeste-des-workflows.md) | `flow.yaml` | [flow.yaml](templates/flow.yaml) |

## The rules

- **R1 — The description says when, never how.** `Use when…`, third person, the main case first, the words
  the agent will look for, a deliverable's name allowed (« needs its plan »), never the steps: an agent that
  reads a summary follows it and skips the body. Aim under 300 characters.
- **R2 — The most important first, and a length per kind** (in each template). A skill is read once and may
  be cut after compaction: what must hold all task long is at the top, written as standing instructions
  (« after every edit, run the tests », not « run the tests »).
- **R3 — What every run needs stays; the rest goes beside**, behind one line that says when to read it. One
  level only: a reference never points to another. Over 100 lines, it opens on its contents. Say whether a
  script is run or read; run it by its interpreter.
- **R4 — The form follows the failure** seen without the skill:
  | The failure | What to write |
  |---|---|
  | the output has the wrong shape | a recipe, with one example |
  | something is missing | a required section or field |
  | it depends on a fact | a condition (« a mobile part: read `ios.md` ») |
  | a discipline broken under pressure | the rule, its red flags, the excuses word for word |
  | a guardrail (production, real data, others' work) | the prohibition, then what to do instead |
  Otherwise say what to do, never what not to; no hedging clause.
- **R5 — Every step ends on « Done when »**, checkable and exhaustive (« every … accounted for »).
- **R6 — Examples only where the output has an exact shape**: one excellent one; several only if they show
  different cases.
- **R7 — One rule, one place.** Search `skills/` and `agents/` first; found, point there. Never copy the repo,
  the foundation or another skill. Cut no-ops: a line the agent would do anyway.
- **R8 — A principle, never a case.** A bad run is fixed by the general rule it broke. A line about one
  project, tool or incident is written only if an eval shows it's needed.
- **R9 — What must hold every time goes into code** (a test, a hook, a script), not prose.
- **R10 — Name another skill as required**: « REQUIRED: `debug` », never an `@` path. A default with an escape
  hatch, not a menu. Nothing dated unless the date is the point.

## The method

1. **Benchmark.** Read the equivalents whole; write what you take and leave, and why. Done when the table
   exists.
2. **Red.** At least three cases in `evals/<skill>/cases.md` (`evals/README.md`), each with « Expected » and
   « Fails if »; run them without the skill (`node scripts/eval-skill.mjs <skill> --baseline`), each at least
   three times. Done when you can name, word for word, what the agent gets wrong.
3. **Write the smallest file that closes those failures**, by its template and the rules. Nothing for a failure
   you didn't see.
4. **Green.** Run the cases with the skill, three times each, on the model of the agent that reads it. Read the
   transcripts, not only the verdicts. A case that passes with and without the skill proves nothing: sharpen
   it, never delete it. A skill loaded without being named (a know-how): test separately that it loads when it
   should and only then. Done when every case passes; its line in `evals/README.md`, dated.
5. **Wire it.** Its path in `.claude-plugin/plugin.json`; named by a `uses`, an agent's `skills:` or another
   skill, or it is never loaded. Done when the conformance test passes with it.

An edit goes through steps 2 to 5 too: the existing cases first, then a case for what the edit fixes.

## Always

- English for everything an agent reads; the person's language only in what shows on their screen (a
  `flow.yaml`'s `title`).
- No project's or person's name (`skillsAgnostic.test.ts`): « the person », `<owner>/<repo>`.
- Derived from someone's skill: say whose, with their licence file beside it, its line in `skills/upstream.yaml`
  and an `upstream.md` mapping each rule taken to its upstream file and rule.
- One commit per skill changed, its eval result in the message.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "It's one line after a bad run, no need to test" | That's how per-case patches pile up. Find the rule it broke; run the cases. |
| "The agent will need this some day" | A line for a failure nobody saw is paid on every load for nothing. |
| "One run passed, it works" | Single samples lie. Three runs, and read them. |
