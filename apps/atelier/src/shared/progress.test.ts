import { describe, expect, it } from 'vitest'
import { countDistinct, planProgress, progressOf } from './progress.js'

// The superpowers sheet's patterns.
const PATTERNS = { total: '^#{2,4}\\s+Task\\s+(\\d+)\\s*:', done: '\\bTask\\s+(\\d+):\\s*complete\\b' }

const PLAN = `# Export CSV Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development

## Global Constraints

- Node 22

---

### Task 1: Le parseur

- [ ] **Step 1: Write the failing test**

\`\`\`markdown
### Task 9: un exemple dans un bloc de code ne compte pas
\`\`\`

### Task 2: L'export

### Task 3: Le bouton
`

const JOURNAL = `# SDD ledger — plan: docs/superpowers/plans/2026-10-10-export.md
Task 1: complete (commits a1b2c3d..d4e5f6a, review clean)
Task 2: fix round 1
Task 2: complete (commits d4e5f6a..e5f6a7b, 1 parked)
Task 2: complete (commits d4e5f6a..e5f6a7b, review clean)
Task 3: parked — nom de variable — Ruling: on garde
`

describe('countDistinct', () => {
  it('counts the distinct values of group 1', () => {
    expect(countDistinct(JOURNAL, PATTERNS.done)).toBe(2)
  })
  it('accepts a bullet before the line', () => {
    expect(countDistinct('- Task 4: complete (commits x..y, review clean)', PATTERNS.done)).toBe(1)
  })
  it('an empty text counts nothing', () => {
    expect(countDistinct('', PATTERNS.total)).toBe(0)
  })
})

describe('progressOf', () => {
  it('no plan: the interview', () => {
    expect(progressOf({ plan: null, journal: null, ended: false, patterns: PATTERNS }).label).toBe('entretien')
  })
  it('a plan without a journal: the plan', () => {
    expect(progressOf({ plan: PLAN, journal: null, ended: false, patterns: PATTERNS }).label).toBe('plan')
  })
  it('a plan and a journal: the code, N/M', () => {
    const p = progressOf({ plan: PLAN, journal: JOURNAL, ended: false, patterns: PATTERNS })
    expect(p).toEqual({ stage: 'code', done: 2, total: 3, label: 'code 2/3' })
  })
  it('a journal with no plan read back (worktree gone): the code, no total', () => {
    expect(progressOf({ plan: null, journal: JOURNAL, ended: false, patterns: PATTERNS }).label).toBe('code 2')
  })
  it('the total is counted outside code blocks', () => {
    expect(progressOf({ plan: PLAN, journal: '', ended: false, patterns: PATTERNS }).total).toBe(3)
  })
  it('an ended session: done', () => {
    expect(progressOf({ plan: PLAN, journal: JOURNAL, ended: true, patterns: PATTERNS }).label).toBe('fini')
  })
})

describe('progressOf without patterns in the sheet', () => {
  it('interview, then in progress, then done, with no counter', () => {
    expect(progressOf({ plan: null, journal: null, ended: false }).label).toBe('entretien')
    expect(progressOf({ plan: PLAN, journal: null, ended: false }).label).toBe('en cours')
    expect(progressOf({ plan: null, journal: JOURNAL, ended: false }).label).toBe('en cours')
    expect(progressOf({ plan: PLAN, journal: JOURNAL, ended: true }).label).toBe('fini')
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
