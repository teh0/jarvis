/**
 * THE BOXES OF A PLAN, AS THE APP READS THEM.
 *
 * A plan's tasks keep one form whatever the language (skills/plan/tasks.md): `### Task N: …`, then `- [ ] <a
 * behaviour>` lines, `- [ ] Committed` last. Jarvis ticks a box from a fact — the builder saw its test pass
 * (plan_check), the builder's commit (db.ts, a builder's hand-back), the code step ended (mission_ticket) — and
 * every place that ticks goes through here: one reading of the form.
 */

const fold = (x) => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[*_`]/g, '').trim().toLowerCase()

/** The line range of task `n` in the plan: [start, end), or null. Its own heading, not a part that only names it. */
export function taskRange(lines, n) {
  const own = (l) => /^#{2,4}\s/.test(l) && new RegExp(`^#{2,4}\\s+\\S+\\s+${n}\\s*[:\\-–—]`).test(l.trim())
  const named = (l) => /^#{2,4}\s/.test(l) && new RegExp(`\\b(task|tache)\\s*${n}\\b`).test(fold(l))
  const start = lines.findIndex(own) >= 0 ? lines.findIndex(own) : lines.findIndex(named)
  if (start < 0) return null
  let end = lines.findIndex((l, i) => i > start && /^#{1,4}\s/.test(l))
  if (end < 0) end = lines.length
  return [start, end]
}

const isBox = (l) => /^\s*- \[[ xX]\]/.test(l)
const isTicked = (l) => /^\s*- \[[xX]\]/.test(l)
const boxText = (l) => fold(l.replace(/^\s*- \[[ xX]\]\s*/, ''))

/**
 * Tick the first open box of task `n` whose text starts with `box`, noting why. What happened: `ticked`, with the
 * boxes left open in the task; `already`; `no-task`; `no-box`.
 */
export function tickBox(plan, n, box, note = '') {
  const lines = plan.split('\n')
  const range = taskRange(lines, String(n).trim().replace(/^\D*/, ''))
  if (!range) return { plan, result: 'no-task' }
  const [start, end] = range
  const want = fold(box)
  const i = lines.findIndex((l, k) => k > start && k < end && isBox(l) && boxText(l).startsWith(want))
  if (i < 0) return { plan, result: 'no-box' }
  if (isTicked(lines[i])) return { plan, result: 'already' }
  lines[i] = lines[i].replace('- [ ]', '- [x]').replace(/\s*:\s*$/, '') + (note ? ` : ${note}` : '')
  const left = lines.slice(start, end).filter((l) => /^\s*- \[ \]/.test(l)).length
  return { plan: lines.join('\n'), result: 'ticked', left }
}

/**
 * A plan once its code step ended: every task whose other boxes are all ticked gets « Committed » ticked, noted
 * as such. A task left with an open box of its own stays as it is: it wasn't built whole.
 */
export function committedAfterCode(plan) {
  const lines = plan.split('\n')
  const heads = lines.map((l, i) => (/^#{2,4}\s+\S+\s+\d+\s*[:\-–—]/.test(l.trim()) ? i : -1)).filter((i) => i >= 0)
  for (const [k, start] of heads.entries()) {
    const end = heads[k + 1] ?? lines.length
    const boxes = lines.slice(start, end).map((l, j) => ({ j: start + j, l })).filter((x) => isBox(x.l))
    const committed = boxes.find((x) => /^\s*- \[ \]\s*committed\b/i.test(x.l))
    if (!committed) continue
    const others = boxes.filter((x) => x !== committed)
    if (others.length && others.every((x) => isTicked(x.l))) lines[committed.j] = committed.l.replace('- [ ]', '- [x]').replace(/\s*$/, '') + ' : the code step ended'
  }
  return lines.join('\n')
}
