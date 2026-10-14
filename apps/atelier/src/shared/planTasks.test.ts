import { describe, expect, it } from 'vitest'
import { parsePlan } from './planTasks.js'
import { planProgress } from './progress.js'

const FRENCH = `## Où ça se passe

- \`src/cart.js\` (\`portions\`) : une portion à 0 renvoie la liste vide.

## Fini quand

- Choisir 0 portion propose encore 1 recette.

## Hors périmètre

- L'écran de paiement.

**Verdict : prêt pour l'IA.**

### Tâche 1 : le compteur de portions

**Fichiers :** \`src/cart.js\` (change : \`portions\`), \`src/cart.test.js\` (crée)
**Donne :** \`portions(n: number): number\`

- [x] **Rouge** : le test laissé dans l'arbre, plus :
      \`\`\`js
      it('0 portion garde une recette', () => {
        expect(portions(0)).toBe(1)
      })
      \`\`\`
      Lancer : \`npm test\` → échoue : \`expected 0 to be 1\`
- [x] **Vert** : \`portions\` dans \`src/cart.js\`
      Lancer : \`npm test\` → 12 passed
- [x] **Vérif** : \`npm run lint\` → rien de neuf
- [x] **Relu**
- [x] **Commité** : \`fix(panier): 0 portion garde une recette\`

Choix : le minimum est 1 — la maquette le montre — on reviendra si le produit dit 0.

### Tâche 2 - l'écran du panier

**Fichiers :** \`src/CartView.tsx\` (change)
**Utilise :** \`portions(n: number): number\`

- [x] **Rouge** : le rendu affiche « 1 recette »
- [ ] **Vert** : \`CartView\` lit \`portions\`
- [ ] **Vérif** : \`npm test\` → 13 passed
- [ ] **Relu**
- [ ] **Commité** : \`feat(panier): l'écran suit le compteur\`

### Tâche 3 : la note de version

- [ ] **Rouge** : rien
- [ ] **Commité**
`

const ENGLISH = `### Task 1: the counter
**Files:** \`src/a.ts\` (change: \`count\`)

- [ ] **Red**: the tests
\`\`\`ts
// - [x] not a box, inside code
expect(count([])).toBe(0)
\`\`\`
- [ ] **Green**: \`count\` in \`src/a.ts\`
- [ ] Check: \`pnpm test\` → 3 passed
- [ ] Committed

## Review (round 1)

- [ ] not a task box
`

describe('parsePlan', () => {
  it('splits a French plan into its brief and its tasks', () => {
    const p = parsePlan(FRENCH)
    expect(p.brief).toMatch(/^## Où ça se passe/)
    expect(p.brief).toContain("**Verdict : prêt pour l'IA.**")
    expect(p.brief).not.toContain('Tâche 1')
    expect(p.tasks.map((t) => [t.n, t.title, t.done, t.total, t.state])).toEqual([
      [1, 'le compteur de portions', 5, 5, 'done'],
      [2, "l'écran du panier", 1, 5, 'inProgress'],
      [3, 'la note de version', 0, 2, 'todo'],
    ])
    expect(p.after).toBe('')
  })

  it('keeps the files line apart, and the other lines as notes', () => {
    const [one, two] = parsePlan(FRENCH).tasks
    expect(one.files).toBe('`src/cart.js` (change : `portions`), `src/cart.test.js` (crée)')
    expect(one.notes).toContain('**Donne :**')
    // a line under the task, after its steps, is the task's, not the last step's
    expect(one.notes).toContain('Choix : le minimum est 1')
    expect(one.steps.at(-1)!.text).toBe("`fix(panier): 0 portion garde une recette`")
    expect(two.files).toBe('`src/CartView.tsx` (change)')
  })

  it('keeps a step\'s code block and run line under it, without their indentation', () => {
    const red = parsePlan(FRENCH).tasks[0].steps[0]
    expect(red).toMatchObject({ label: 'Rouge', checked: true })
    expect(red.text).toBe(
      [
        "le test laissé dans l'arbre, plus :",
        '',
        '```js',
        "it('0 portion garde une recette', () => {",
        '  expect(portions(0)).toBe(1)',
        '})',
        '```',
        'Lancer : `npm test` → échoue : `expected 0 to be 1`',
      ].join('\n'),
    )
    expect(parsePlan(FRENCH).tasks[0].steps.map((s) => s.label)).toEqual(['Rouge', 'Vert', 'Vérif', 'Relu', 'Commité'])
  })

  it('reads an English plan: plain labels, a code block at the margin, a review after', () => {
    const p = parsePlan(ENGLISH)
    expect(p.brief).toBe('')
    const [t] = p.tasks
    expect(t.files).toBe('`src/a.ts` (change: `count`)')
    expect(t.steps.map((s) => [s.label, s.checked])).toEqual([
      ['Red', false],
      ['Green', false],
      ['Check', false],
      ['Committed', false],
    ])
    expect(t.steps[0].text).toContain('// - [x] not a box, inside code')
    expect(t.steps[2].text).toBe('`pnpm test` → 3 passed')
    expect(t.total).toBe(4)
    expect(p.after).toBe('## Review (round 1)\n\n- [ ] not a task box')
  })

  it('gives the board its count: a task done is one whose boxes are all ticked', () => {
    expect(planProgress(FRENCH)).toEqual({ done: 1, total: 3 })
    expect(planProgress(ENGLISH)).toEqual({ done: 0, total: 1 })
  })

  it('finds no task in a plan without any', () => {
    expect(parsePlan('## Verdict\n\nMissing information.\n\n```\n### Task 1: x\n```').tasks).toEqual([])
    expect(parsePlan('').tasks).toEqual([])
  })

  it('reads a vertical slice: what you will see, what blocks it, its behaviours, and the builder block folded apart', () => {
    const md = [
      '## Fini quand',
      '- 3 recettes cuisinées cette semaine viennent en tête',
      '',
      '## Tâches',
      '### Tâche 2 : la section des recettes récentes apparaît',
      "**On verra :** en ouvrant le catalogue, la section en tête avec les recettes de la semaine.",
      '**Bloquée par :** Tâche 1',
      '',
      '- [x] Avec 3 recettes cuisinées cette semaine, elles viennent en tête',
      '- [ ] Sans recette utilisée, la section n’apparaît pas',
      '- [ ] Commité',
      '',
      "**Pour l'implémenteur**",
      '- Fichiers : `app/catalog.dart`',
      '- Test :',
      '  ```dart',
      '  - [ ] not a box, inside the builder block',
      '  ```',
    ].join('\n')
    const [task] = parsePlan(md).tasks
    expect(task.title).toBe('la section des recettes récentes apparaît')
    expect(task.shows).toBe('en ouvrant le catalogue, la section en tête avec les recettes de la semaine.')
    expect(task.blockedBy).toBe('Tâche 1')
    expect(task.steps.map((x) => [x.text, x.checked])).toEqual([
      ['Avec 3 recettes cuisinées cette semaine, elles viennent en tête', true],
      ['Sans recette utilisée, la section n’apparaît pas', false],
      ['', false],
    ])
    expect(task.steps[2].label).toBe('Commité')
    expect(task.builder).toContain('app/catalog.dart')
    expect(task.notes).toBe('')
    expect([task.done, task.total, task.state]).toEqual([1, 3, 'inProgress'])
  })
})

