/**
 * What the sample mission's agents were asked and what they handed back (conversationSample.ts), in English as a
 * brain's session reads them: a task in a line for each brief, a report per run — its status first, what was done,
 * the proof, the files, what to know next. By the run's id (missionSample.ts). The line for the person that ends a
 * report is screen text: it comes from the catalogue.
 */

/** Each run's task, as its brief states it. */
export const TASKS: Record<string, string> = {
  r8: 'Split ticket #1 into tasks a builder can take one at a time. Read the preload and the main process first: the plan is already read every minute there, do not plan a second reading.',
  r5: 'Build task 1 to 3 of the plan: expose the plan to the renderer through the preload, read it every minute, and test it.',
  r4: 'Review the code of ticket #1 against its plan. Run the tests yourself. A missing case in the plan is a finding, not a nit.',
  r9: 'The review failed: nothing tests the case where no plan is known. Add the two tests it asks for (no plan at start, plan gone after a reading) and make them pass. Change nothing else.',
  r10: 'Review the two tests added on ticket #1 since the failed review. Only those: the rest was reviewed.',
  r11: 'Play the demo of ticket #1 in the demo browser: open Jarvis, wait a minute, check the bar reads the plan. Three steps, each with its screenshot.',
  r3: 'Split ticket #3 (the hover card that says the plan) into tasks. The gauge of ticket #2 is not built yet: the card must not depend on it.',
  r12: 'Build ticket #3 from its plan: the hover card, each window of the plan with what is used and when it resets.',
  r13: 'Review ticket #3 against its plan. Check the card closes when the pointer leaves, and what it says with no plan known.',
  r2: 'Play the demo of ticket #3: hover the gauge, read the card, leave it. Four steps, each with its screenshot.',
  r7: 'Build ticket #5: the percentage beside the gauge, in mono, following the plan as the gauge does. Tests first.',
  r14: 'Split ticket #2 (the gauge in the bar) into tasks. The reading of #1 is shipped: build on it.',
  r1: 'Build ticket #2 from its plan: the 28 px well at the right of the clock, filled from the left with what remains of the week, amber under 20 %, red under 5 %.',
  r6: 'Review ticket #5 against its plan. The percentage must never disagree with the gauge.',
}

/** Each finished run's report, as it handed back. */
export const REPORTS: Record<string, string> = {
  r8: `Status: done

## The plan
Three tasks, each one commit, each with its proof. Written to the ticket with \`plan_write\`.

1. **Expose the plan to the renderer.** \`ipcMain.handle('plan:get')\` already exists in \`main/planUsage.ts\` and answers \`{ windows: [{ kind, usedPct, resetsAt }] }\`. The preload does not hand it to the renderer yet: add \`plan()\` to \`window.atelier\`.
2. **Read it every minute.** A \`usePlan()\` hook in \`lib/plan.ts\`, one reading at mount then every 60 s, cleared on unmount. One reader for the whole window: the bar and Settings › Accounts share it.
3. **Test it.** \`usePlan\` with a fake bridge: a reading at mount, a second after 60 s, nothing after unmount.

## What I read
- \`main/planUsage.ts\`: the plan is fetched from Claude Code every minute and kept in memory. Nothing to add in the main process.
- \`preload/index.ts\`: 41 members on \`atelier\`, none for the plan.
- \`components/shell/userBar.tsx\`: Settings reads the plan through its own interval today (300 s). Task 2 replaces it.

## Risks
- The plan can be unknown (no Claude account, first launch offline). The plan does not cover it yet: I left it to the reviewer to say whether it belongs to #1 or #4.

## Follow-ups
- Settings › Accounts could drop its own interval once \`usePlan\` lands (not in this ticket).`,

  r5: `Status: done

## What I did
- Added \`plan()\` to the preload (\`preload/index.ts\`), typed in \`index.d.ts\`.
- Added \`usePlan()\` in \`lib/plan.ts\`: one reading at mount, then every 60 s; the timer cleared on unmount.
- Settings › Accounts now reads through \`usePlan()\`: its own 300 s interval is gone.

## Proof
- \`pnpm test\`: 212 passed (3 new in \`lib/plan.test.ts\`).
- \`pnpm typecheck\`: clean.
- Commits: \`4f1c2ad\` (preload), \`9b02e17\` (hook and tests), \`c51d0aa\` (Settings).

## Files
- apps/atelier/src/preload/index.ts (+4 −0)
- apps/atelier/src/preload/index.d.ts (+2 −0)
- apps/atelier/src/renderer/src/lib/plan.ts (+38 −0)
- apps/atelier/src/renderer/src/lib/plan.test.ts (+52 −0)
- apps/atelier/src/renderer/src/components/settings/claudeAccounts.tsx (+3 −11)

## Learned
- The plan's windows come in no fixed order: I sort them by kind (session, then week) in the hook.`,

  r4: `Status: failed

## Verdict
The code follows the plan, but the plan misses a case the screen will meet on day one: **no plan known**. Two tests are missing; I would not ship without them.

## Findings
1. **Blocking.** \`usePlan()\` returns \`undefined\` both before the first reading and when Claude Code has no plan. The bar cannot tell "loading" from "none". Expected: \`null\` for none, \`undefined\` while loading. Test it.
2. **Blocking.** When a reading fails after a good one, the hook keeps the old plan forever. Expected: the plan drops to \`null\` after a failed reading. Test it.
3. Minor. \`lib/plan.ts\` line 21: the interval is 60_000 written twice; one constant.

## Proof
- \`pnpm test\`: 212 passed — but none covers findings 1 and 2.
- Reproduced finding 2 by hand: unplugged the network, waited two minutes, the hook still returned the plan from before.

## Files read
- lib/plan.ts, lib/plan.test.ts, preload/index.ts, settings/claudeAccounts.tsx`,

  r9: `Status: done

## What I did
- \`usePlan()\` now returns \`undefined\` while loading and \`null\` when no plan is known.
- A failed reading after a good one drops the plan to \`null\`.
- The interval is one constant, \`PLAN_EVERY_MS\`.

## Proof
- \`pnpm test\`: 214 passed (2 new: "no plan at start", "plan gone after a failed reading").
- Commit \`e7a90b4\`.

## Files
- apps/atelier/src/renderer/src/lib/plan.ts (+9 −4)
- apps/atelier/src/renderer/src/lib/plan.test.ts (+31 −0)`,

  r10: `Status: done

## Verdict
Both findings are fixed and tested. Nothing else changed since the last review: \`git diff 9b02e17..e7a90b4\` touches \`lib/plan.ts\` and its test only.

## Proof
- \`pnpm test\`: 214 passed.
- Read the two new tests: each fails on the code before \`e7a90b4\` (checked by reverting the fix locally).`,

  r11: `Status: done

## Demo
Played in the demo browser on \`feat/forfait\`, 3 steps out of 3.

1. Open Jarvis: the bar is drawn, no gauge yet (ticket #2) — \`window.atelier.plan()\` answers \`{ windows: [{ kind: 'week', usedPct: 28 }] }\` in the console. Screenshot 1.
2. Wait 60 s: a second reading lands, same answer. Screenshot 2.
3. Cut the network, wait 60 s: the reading fails, the plan reads \`null\`. Screenshot 3.

## Proof
- Screenshots: demo/forfait-1.png, demo/forfait-2.png, demo/forfait-3.png
- Console log kept in demo/forfait.log`,

  r3: `Status: done

## The plan
Two tasks, written to the ticket with \`plan_write\`.

1. **The card.** A kit HoverCard on the gauge's spot in the bar, opening after 300 ms: each window of the plan on its line — its name, a thin bar of what is used, "resets Monday at 10:00" read from \`resetsAt\` in local time.
2. **No plan known.** The card says so in one line ("No plan known this week") instead of an empty card.

## What I read
- \`components/ui/hover-card.tsx\`: the kit's hover card, already used by the ticket peek. Nothing to build.
- \`lib/plan.ts\`: \`usePlan()\` from #1, with \`null\` for none.

## Risks
- The gauge of #2 is not built: the card hangs on a placeholder of the same size until it lands. No dependency on #2's code.`,

  r12: `Status: done

## What I did
- \`components/shell/planCard.tsx\`: the hover card, each window on its line with its bar and its reset time.
- With no plan known, one line instead of the windows.
- Hung on a 28 px placeholder in the bar until #2 lands.

## Proof
- \`pnpm test\`: 218 passed (4 new in \`planCard.test.tsx\`).
- \`pnpm typecheck\`: clean.
- Commits \`1d0c3e2\`, \`a8f6b51\`.

## Files
- apps/atelier/src/renderer/src/components/shell/planCard.tsx (+86 −0)
- apps/atelier/src/renderer/src/components/shell/planCard.test.tsx (+64 −0)
- apps/atelier/src/renderer/src/components/shell/userBar.tsx (+6 −1)`,

  r13: `Status: done

## Verdict
Nothing to change. The card follows the plan; it closes when the pointer leaves (checked in the test and by hand); with no plan known it says so in one line.

## Proof
- \`pnpm test\`: 218 passed.
- Read the four tests: each names what it checks, none is a snapshot.`,

  r2: `Status: done

## Demo
Played in the demo browser on \`feat/hover-plan\`, 4 steps out of 4.

1. Hover the gauge's spot: the card opens after 300 ms. Screenshot 1.
2. It shows two windows — session 12 % used, resets at 15:00; week 72 % used, resets Monday at 10:00. Screenshot 2.
3. Leave it: it closes. Screenshot 3.
4. With the plan cut: "No plan known this week". Screenshot 4.

## What is left
- The person's own test: the card is meant to be read at a glance, a screenshot cannot say whether it is.`,

  r14: `Status: done

## The plan
Three tasks, written with \`plan_write\`.

1. **The well.** 28 × 10 px, a 1 px hairline, at the right of the clock in the bar.
2. **The fill.** From the left, of what remains of the week: \`remaining = 100 - usedPct\`, rounded, bounded to [0, 100]; no week window gives the empty well.
3. **The tone.** Amber under 20 %, red under 5 %, through the kit's tones, never a colour of its own.

## What I read
- \`lib/plan.ts\` (#1, shipped) and \`components/shell/planCard.tsx\` (#3): the card hangs on a placeholder the gauge replaces.
- \`components/ui/gauge.tsx\`: the kit's CellMeter draws cells, not a continuous fill. A fill is a new variant of the kit piece, with its render test.`,

  r7: `Status: done

## What I did
- The percentage beside the gauge's spot, in mono, \`text-xs\`, the muted ink.
- It reads the same \`remaining\` as the gauge will (\`remainingOf\` in \`lib/plan.ts\`): they cannot disagree.
- Tests first: \`remainingOf\` rounds, bounds, and gives \`null\` with no week window.

## Proof
- \`pnpm test\`: 221 passed (3 new).
- Commits \`5c2e9f0\`, \`0b7d4a1\`.

## Files
- apps/atelier/src/renderer/src/lib/plan.ts (+14 −0)
- apps/atelier/src/renderer/src/lib/plan.test.ts (+27 −0)
- apps/atelier/src/renderer/src/components/shell/userBar.tsx (+5 −0)`,
}
