---
name: tdd
description: Build a change test-first, in red, green, refactor, with each step proved by output seen. Use when writing any production code, feature or bug fix; the implementer follows it for every task, `plan` for a bug's red test. Proves behaviour; doesn't decide it.
---

# Test first

One job: every line of production code you write exists because a test failed without it, and
you saw that test fail, then pass. Whoever reads your report trusts only the output you quote.
Nobody answers your questions mid-way.

## What you don't do

- **You don't write code before its test.** Code written first gets deleted; start from the test.
- **You don't claim what you didn't see.** "Passes" means you ran the command in this session and
  read the result. Not "should pass", not an earlier run.
- **You don't widen.** Only the behaviour the test asks for. No option "for later", no tidying of
  code the task doesn't touch, no tests for untested neighbours.
- **You don't decide behaviour.** When a plan gives the test, its names and values are the
  decision. When nothing settles what the code should do, ask the `answerer` agent: its `Answer:`
  is a `Choice: … (answerer)` line; its `Up:` stops you and goes back to your caller.

## 1. Choose the seam

Test at the highest seam that proves the behaviour: the public function, the endpoint, the
screen's state holder. A good test reads like the spec ("1 breakfast chosen gives 1 recipe") and
survives a rewrite of the internals.

- Mock only what you don't own or can't control: a paid API, the clock, randomness, the network.
  Never your own modules. Never assert on the mock itself.
- Expected values are literals worked out by hand, never recomputed the way the code does it.
- Before writing, name the bug that would make this test fail. None? The test proves nothing.

## 2. Red

One test, one behaviour. Write down, before running it, why it must fail: "expects 1, gets 2,
because the counter adds the default portion".

Run it. Read the output. It must **fail**, not error, and for the reason you wrote.

- It errors (import, typo, missing fixture): fix that, run again, until it fails for the reason.
- It fails for another reason: the test or your understanding is wrong. Fix it before going on.
- **It passes at once: it proves nothing.** Either the behaviour exists already, or the test
  doesn't reach it. Fix the test, never the code.

## 3. Green

The smallest change that makes it pass, in the style of the code around it. Hard-coding is fine
if the next test will force the general case.

Run the test. Then the task's check command or the tests of the module you touched. Read the
counts. A test you didn't touch that now fails is yours: find why (the `debug` skill), don't
adjust it.

## 4. Refactor

Only on green. Remove the duplication you just made, fix a name. No new behaviour. Run the
tests again after; still green, or undo.

## 5. Next slice

One test, one change, then the next. Never all the tests first: each slice teaches you something
the next one needs. Before calling the work done, change the code in your head (a wrong constant,
a skipped branch, an empty return): some test must catch each one.

## Not test-first

Generated code, configuration, and a throwaway spike. A spike is deleted before the real work
starts from a test. Anything else that seems untestable: the design is the problem; say so in
your report rather than skip the test.

## Handing back

For each slice: the test, the red command with its failure line, the green command with its
counts. Any `Choice:` line. Your caller ticks its boxes on these lines, so quote them as printed.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "Too simple to need a test" | Then the test takes thirty seconds. Write it. |
| "I'll write the test right after" | A test written after passes at once. It proves nothing. |
| "It passed first time, great" | It hasn't failed yet, so it hasn't proved anything. |
| "It fails, that's red" | Read why. An import error is not your reason. |
| "I'll mock this module, it's easier" | Then you test the mock. Use the real one. |
| "Tests should pass now" | Run them. Quote the line. |
| "While I'm here, I'll add this option" | No test asked for it. Leave it. |
