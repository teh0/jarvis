import { describe, expect, it } from 'vitest'
import { countDistinct, progressOf } from './progression.js'

// Les motifs de la fiche superpowers.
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

describe('compter', () => {
  it('compte les valeurs distinctes du groupe 1', () => {
    expect(countDistinct(JOURNAL, PATTERNS.done)).toBe(2)
  })
  it('accepte une puce devant la ligne', () => {
    expect(countDistinct('- Task 4: complete (commits x..y, review clean)', PATTERNS.done)).toBe(1)
  })
  it('un texte vide ne compte rien', () => {
    expect(countDistinct('', PATTERNS.total)).toBe(0)
  })
})

describe('progression', () => {
  it('pas de plan : l’entretien', () => {
    expect(progressOf({ plan: null, journal: null, ended: false, patterns: PATTERNS }).label).toBe('entretien')
  })
  it('un plan sans journal : le plan', () => {
    expect(progressOf({ plan: PLAN, journal: null, ended: false, patterns: PATTERNS }).label).toBe('plan')
  })
  it('un plan et un journal : le code, N/M', () => {
    const p = progressOf({ plan: PLAN, journal: JOURNAL, ended: false, patterns: PATTERNS })
    expect(p).toEqual({ stage: 'code', done: 2, total: 3, label: 'code 2/3' })
  })
  it('un journal sans plan relu (dossier parti) : le code, sans total', () => {
    expect(progressOf({ plan: null, journal: JOURNAL, ended: false, patterns: PATTERNS }).label).toBe('code 2')
  })
  it('le total se compte hors blocs de code', () => {
    expect(progressOf({ plan: PLAN, journal: '', ended: false, patterns: PATTERNS }).total).toBe(3)
  })
  it('une session terminée : fini', () => {
    expect(progressOf({ plan: PLAN, journal: JOURNAL, ended: true, patterns: PATTERNS }).label).toBe('fini')
  })
})

describe('progression sans motifs dans la fiche', () => {
  it('entretien, puis en cours, puis fini, sans compteur', () => {
    expect(progressOf({ plan: null, journal: null, ended: false }).label).toBe('entretien')
    expect(progressOf({ plan: PLAN, journal: null, ended: false }).label).toBe('en cours')
    expect(progressOf({ plan: null, journal: JOURNAL, ended: false }).label).toBe('en cours')
    expect(progressOf({ plan: PLAN, journal: JOURNAL, ended: true }).label).toBe('fini')
  })
})
