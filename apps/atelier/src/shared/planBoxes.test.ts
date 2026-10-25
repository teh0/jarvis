import { describe, expect, it } from 'vitest'
import { committedAfterCode, taskRange, tickBox } from './planBoxes.mjs'

const plan = ['## Fini quand', '- 400 g', '', '### Tâche 1 : Les quantités', '', '- [ ] **Rouge** : `x.test.js`', '- [ ] Vert', '- [ ] Committed', '', '#### Task 2: Les kilos', '', '- [x] 1 kg : vu', '- [ ] Committed'].join('\n')

describe("a plan's boxes", () => {
  it('finds a task by its own heading, in either language, not by a part that names it', () => {
    const lines = plan.split('\n')
    expect(taskRange(lines, 1)).toEqual([3, 9])
    expect(taskRange(lines, '2')).toEqual([9, 13])
    expect(taskRange(lines, 3)).toBeNull()
  })

  it('ticks the first open box that starts with the words, accents and case aside, and notes why', () => {
    const r = tickBox(plan, 'Tâche 1', 'rouge', '4 fail')
    expect(r).toMatchObject({ result: 'ticked', left: 2 })
    expect(r.plan).toContain('- [x] **Rouge** : `x.test.js` : 4 fail')
    expect(tickBox(r.plan, 1, 'Rouge')).toMatchObject({ result: 'already' })
    expect(tickBox(plan, 1, 'bleu')).toMatchObject({ result: 'no-box' })
    expect(tickBox(plan, 9, 'rouge')).toMatchObject({ result: 'no-task' })
  })

  it('ticks Committed on a task built whole once the code step ended, and leaves the others', () => {
    const after = committedAfterCode(plan)
    expect(after).toContain('- [x] 1 kg : vu\n- [x] Committed : the code step ended')
    expect(after).toContain('- [ ] Vert\n- [ ] Committed\n')
  })
})
