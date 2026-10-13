import { describe, expect, it } from 'vitest'
import { countDistinct, planProgress } from './progress.js'

const DONE = '\\bTask\\s+(\\d+):\\s*complete\\b'

describe('countDistinct', () => {
  it('counts the distinct values of group 1', () => {
    expect(countDistinct('Task 1: complete\nTask 2: complete\nTask 1: complete', DONE)).toBe(2)
  })
  it('accepts a bullet before the line', () => {
    expect(countDistinct('- Task 4: complete (commits x..y, review clean)', DONE)).toBe(1)
  })
  it('an empty text counts nothing', () => {
    expect(countDistinct('', DONE)).toBe(0)
  })
})

describe('planProgress', () => {
  it('counts tasks whose boxes are all ticked', () => {
    const body = [
      '# A portion at 0 still offers a recipe',
      '### Tâche 1 : le compteur',
      '- [x] Rouge',
      '- [x] Vert',
      '### Tâche 2 : l’écran',
      '- [x] Rouge',
      '- [ ] Vert',
      '## Relecture (tour 1)',
      '- [ ] not a task box',
    ].join('\n')
    expect(planProgress(body)).toEqual({ done: 1, total: 2 })
  })

  it('ignores headings in code blocks, and says nothing without a plan', () => {
    expect(planProgress('```\n### Task 1: x\n- [x] a\n```')).toBeNull()
    expect(planProgress('# Just a request')).toBeNull()
  })
})
