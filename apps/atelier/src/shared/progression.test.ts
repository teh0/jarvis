import { describe, expect, it } from 'vitest'
import { compterTaches, tachesFinies, progression } from './progression.js'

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

describe('compterTaches', () => {
  it('compte les titres « ### Task N: », hors blocs de code', () => {
    expect(compterTaches(PLAN)).toBe(3)
  })
  it('un plan vide n’a pas de tâche', () => {
    expect(compterTaches('')).toBe(0)
  })
})

describe('tachesFinies', () => {
  it('compte les numéros distincts des lignes « Task N: complete »', () => {
    expect(tachesFinies(JOURNAL)).toBe(2)
  })
  it('accepte une puce devant la ligne', () => {
    expect(tachesFinies('- Task 4: complete (commits x..y, review clean)')).toBe(1)
  })
})

describe('progression', () => {
  it('pas de plan : l’entretien', () => {
    expect(progression({ plan: null, journal: null, terminee: false }).libelle).toBe('entretien')
  })
  it('un plan sans journal : le plan', () => {
    expect(progression({ plan: PLAN, journal: null, terminee: false }).libelle).toBe('plan')
  })
  it('un plan et un journal : le code, N/M', () => {
    const p = progression({ plan: PLAN, journal: JOURNAL, terminee: false })
    expect(p).toEqual({ etape: 'code', faites: 2, total: 3, libelle: 'code 2/3' })
  })
  it('un journal sans plan relu (dossier parti) : le code, sans total', () => {
    expect(progression({ plan: null, journal: JOURNAL, terminee: false }).libelle).toBe('code 2')
  })
  it('une session terminée : fini', () => {
    expect(progression({ plan: PLAN, journal: JOURNAL, terminee: true }).libelle).toBe('fini')
  })
})
