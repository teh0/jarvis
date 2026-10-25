/** The line range [start, end) of task n in a plan's lines; null when the plan has no such task (see planBoxes.mjs). */
export function taskRange(lines: string[], n: string | number): [number, number] | null
/** Tick the first open box of task n whose text starts with `box`, with a note. */
export function tickBox(plan: string, n: string | number, box: string, note?: string): { plan: string; result: 'ticked' | 'already' | 'no-task' | 'no-box'; left?: number }
/** « Committed » ticked on every task built whole, once the code step ended. */
export function committedAfterCode(plan: string): string
