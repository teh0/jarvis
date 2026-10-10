import { describe, expect, it } from 'vitest'
import { compter, progression } from './progression.js'

// Les motifs de la fiche superpowers.
const MOTIFS = { total: '^#{2,4}\\s+Task\\s+(\\d+)\\s*:', faite: '\\bTask\\s+(\\d+):\\s*complete\\b' }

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
    expect(compter(JOURNAL, MOTIFS.faite)).toBe(2)
  })
  it('accepte une puce devant la ligne', () => {
    expect(compter('- Task 4: complete (commits x..y, review clean)', MOTIFS.faite)).toBe(1)
  })
  it('un texte vide ne compte rien', () => {
    expect(compter('', MOTIFS.total)).toBe(0)
  })
})

describe('progression', () => {
  it('pas de plan : l’entretien', () => {
    expect(progression({ plan: null, journal: null, terminee: false, motifs: MOTIFS }).libelle).toBe('entretien')
  })
  it('un plan sans journal : le plan', () => {
    expect(progression({ plan: PLAN, journal: null, terminee: false, motifs: MOTIFS }).libelle).toBe('plan')
  })
  it('un plan et un journal : le code, N/M', () => {
    const p = progression({ plan: PLAN, journal: JOURNAL, terminee: false, motifs: MOTIFS })
    expect(p).toEqual({ etape: 'code', faites: 2, total: 3, libelle: 'code 2/3' })
  })
  it('un journal sans plan relu (dossier parti) : le code, sans total', () => {
    expect(progression({ plan: null, journal: JOURNAL, terminee: false, motifs: MOTIFS }).libelle).toBe('code 2')
  })
  it('le total se compte hors blocs de code', () => {
    expect(progression({ plan: PLAN, journal: '', terminee: false, motifs: MOTIFS }).total).toBe(3)
  })
  it('une session terminée : fini', () => {
    expect(progression({ plan: PLAN, journal: JOURNAL, terminee: true, motifs: MOTIFS }).libelle).toBe('fini')
  })
})

describe('progression sans motifs dans la fiche', () => {
  it('entretien, puis en cours, puis fini, sans compteur', () => {
    expect(progression({ plan: null, journal: null, terminee: false }).libelle).toBe('entretien')
    expect(progression({ plan: PLAN, journal: null, terminee: false }).libelle).toBe('en cours')
    expect(progression({ plan: null, journal: JOURNAL, terminee: false }).libelle).toBe('en cours')
    expect(progression({ plan: PLAN, journal: JOURNAL, terminee: true }).libelle).toBe('fini')
  })
})
