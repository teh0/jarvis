---
name: tdd
description: Use when writing any production code, feature or bug fix.
---

# Test first

> Adapted from Superpowers' `test-driven-development` (MIT, `LICENSE-superpowers`).

One job: every line of production code you write exists because a test failed without it, and
you saw that test fail, then pass. Whoever reads your report trusts only the output you quote.
Nobody answers your questions mid-way.

## Your bounds

- **The test comes first.** Code written before its test gets deleted; start from the test.
- **"Passes" means a command you ran in this session and read.** Not "should pass", not an earlier run.
- **Each run gets a limit a little over its usual time.** A test silent past it is stuck, not slow:
  find why before running it again.
- **Only the behaviour the test asks for.** An option "for later", tidying code the task doesn't
  touch, tests for untested neighbours: each is another task.
- **The plan decides behaviour**: its names and values are the test's. When nothing settles what the
  code should do, stop: the question goes back to whoever sent you (in a ticket, `jarvis:ticket`
  takes it; in a discussion, the person).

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

Run the test: the narrowest command that proves the step. The wide one (the module's tests, the
task's check command) runs once, when the slices are done, before you commit: on a slow build each
run costs a minute. Read the counts. A test you didn't touch that now fails is yours: find why
(the `debug` skill), don't adjust it.

## 4. Refactor

Only on green. Remove the duplication you just made, fix a name. No new behaviour. Run the
slice's test again after; still green, or undo.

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
counts, quoted as printed: a box is ticked on these lines. Any `Choice:` line.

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
