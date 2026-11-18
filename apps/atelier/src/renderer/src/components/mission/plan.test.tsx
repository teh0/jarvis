// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import PlanView, { planStages } from './plan'
import { parsePlan } from '../../../../shared/planTasks'

afterEach(cleanup)

const PLAN = `## Où ça se passe

- \`src/cart.js\` : une portion à 0 renvoie la liste vide.

### Tâche 1 : le compteur de portions

- [x] **Rouge** : le test
- [x] **Commité** : \`fix(panier): 0 portion garde une recette\`

### Tâche 2 - l'écran du panier

- [x] **Rouge** : le rendu affiche « 1 recette »
- [ ] **Vert** : \`CartView\` lit \`portions\`
- [ ] **Commité**
`

describe('PlanView', () => {
  it('shows the tasks first, in one column, the plan’s words folded under them', () => {
    const { container, getByRole, queryByText } = render(<PlanView text={PLAN} />)
    expect(container.textContent).toContain(t('planView.at', { n: 2, total: 2 }))
    expect(container.querySelector('aside')).toBeNull()
    expect(queryByText(/une portion à 0 renvoie/)).toBeNull()
    fireEvent.click(getByRole('button', { name: new RegExp(t('planView.fullPlan')) }))
    expect(queryByText(/une portion à 0 renvoie/)).not.toBeNull()
  })
})

describe('planStages', () => {
  it('makes each task a stage, its steps under it, the commit last with its hash, the first step left undone at work', () => {
    const stages = planStages(parsePlan(PLAN).tasks)
    expect(stages.map((s) => `${s.id}:${s.state}`)).toEqual(['task-1:done', 'task-2:current'])
    expect(stages[1].steps.map((l) => `${l.title}:${l.state}`)).toEqual(['Rouge : le rendu affiche « 1 recette »:done', `Vert : \`CartView\` lit \`portions\`:current`, `${t('planView.commit')}:todo`])
  })
})
