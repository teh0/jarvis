import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { kindOf } from './canvas'
import { flowContext, flowCounts, flowNodes, linesOf, nodeAt, sourceLine } from './flowSource'

const TEMPLATES = join(__dirname, '../../../../skills/design-flows/templates')
const reserver = readFileSync(join(TEMPLATES, 'reserver.mmd'), 'utf8')

describe('flowContext', () => {
  it('reads the leading block, a value going on over its indented lines', () => {
    const c = flowContext('%% title: Book a night\n%% task: Book\n%% who: A walker,\n%%   the night before.\nflowchart LR\n  a --> b\n%% late: not read')
    expect(c).toEqual({ title: 'Book a night', fields: [{ key: 'task', value: 'Book' }, { key: 'who', value: 'A walker, the night before.' }] })
  })
  it('passes over a front matter, a directive and plain comments; keeps repeated keys', () => {
    const c = flowContext('---\nconfig:\n  layout: elk\n---\n%%{init: {}}%%\n%% a plain remark without key\n%% decided: one\n%% decided: two\ngraph TD\n')
    expect(c.fields).toEqual([{ key: 'decided', value: 'one' }, { key: 'decided', value: 'two' }])
    expect(c.title).toBeUndefined()
  })
  it('has nothing to say of a bare diagram', () => {
    expect(flowContext('flowchart LR\n  a --> b')).toEqual({ fields: [] })
  })
  it('reads the template', () => {
    const c = flowContext(reserver)
    expect(c.title).toBe('Réserver une nuit')
    expect(c.fields.map((f) => f.key)).toEqual(['task', 'who', 'success'])
    expect(c.fields[1].value).toBe('Une randonneuse qui prépare sa boucle du week-end, la veille au soir, souvent sur son canapé.')
  })
})

describe('flowNodes', () => {
  const ids = (src: string): string[] => flowNodes(src).map((n) => n.id)
  it('finds the nodes of links in every form', () => {
    expect(ids('a --> b')).toEqual(['a', 'b'])
    expect(ids('a -->|yes| b{Ok?}')).toEqual(['a', 'b'])
    expect(ids('a -.->|no| b')).toEqual(['a', 'b'])
    expect(ids('a -- some words --> b')).toEqual(['a', 'b'])
    expect(ids('a -. maybe .-> b')).toEqual(['a', 'b'])
    expect(ids('a ==> b --- c ~~~ d')).toEqual(['a', 'b', 'c', 'd'])
    expect(ids('a-->b')).toEqual(['a', 'b'])
    expect(ids('a <--> b')).toEqual(['a', 'b'])
    expect(ids('a --> b & c; d --> e')).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
  it('passes over shapes and the words in them', () => {
    expect(ids('carte([Carte<br/><small>Explorer, 1.0</small>]) --> fiche')).toEqual(['carte', 'fiche'])
    expect(ids('x["a --> b (c)"] --> y{{Hex}} --> z>Flag] --> w[(Db)]')).toEqual(['x', 'y', 'z', 'w'])
    expect(ids('n@{ shape: diam, label: "Ok?" } --> m:::screen')).toEqual(['n', 'm'])
  })
  it('skips lines that name no node', () => {
    expect(ids('flowchart LR\n  %% a --> b\n  classDef x fill:#fff\n  class a,b x\n  subgraph s [S]\n  end\n  style a fill:#fff')).toEqual([])
  })
  it('says where each node is, columns from the line start', () => {
    const [a, b] = flowNodes('flowchart LR\n  fiche["Fiche"] -->|Go| nuit')
    expect(a).toEqual({ id: 'fiche', line: 2, from: 2, to: 7, shaped: true })
    expect(b).toEqual({ id: 'nuit', line: 2, from: 25, to: 29, shaped: false })
  })
})

describe('linesOf and nodeAt', () => {
  const nodes = flowNodes(reserver)
  it('gives a node its shaping line first, then every line naming it', () => {
    const lines = reserver.split('\n')
    const [first, ...rest] = linesOf(nodes, 'paie')
    expect(lines[first - 1]).toContain('paie["1.5 · Paiement')
    expect(rest.length).toBeGreaterThanOrEqual(3)
    expect(rest.every((l) => lines[l - 1].includes('paie'))).toBe(true)
    expect(linesOf(nodes, 'nobody')).toEqual([])
  })
  it('names the node under the cursor, else the first of its line', () => {
    const n = flowNodes('flowchart LR\n  fiche --> nuit\n\n  class fiche screen')
    expect(nodeAt(n, 2, 13)).toBe('nuit')
    expect(nodeAt(n, 2, 0)).toBe('fiche')
    expect(nodeAt(n, 3)).toBeNull()
    expect(nodeAt(n, 4)).toBeNull()
  })
})

describe('flowCounts', () => {
  it('counts the steps of the template by their class and decisions by their shape', () => {
    expect(flowCounts(reserver)).toEqual({ entry: 3, screen: 5, state: 2, decision: 3, system: 1, finish: 2 })
  })
  it('reads the inline class too', () => {
    expect(flowCounts('flowchart LR\n  a:::entry --> b{{Hex}}\n  b --> c["C"]:::screen').entry).toBe(1)
    expect(flowCounts('flowchart LR\n  a([A]):::entry --> b{{Hex}}').decision).toBe(0)
  })
})

describe('the kind of a Mermaid file', () => {
  it('is a diagram', () => {
    expect(kindOf('flows/reserver.mmd')).toBe('diagram')
    expect(kindOf('sitemap/sitemap.MMD')).toBe('diagram')
  })
})

describe('sourceLine', () => {
  it('counts back the comment lines Mermaid drops, and a front matter', () => {
    const src = '%% title: A\n%% task: B\n\nflowchart LR\n  %% a note\n  a --> b\n  b --> (('
    expect(sourceLine(src, 1)).toBe(4)
    expect(sourceLine(src, 2)).toBe(6)
    expect(sourceLine(src, 3)).toBe(7)
    expect(sourceLine('---\ntitle: x\n---\nflowchart LR\n  a --> ((', 2)).toBe(5)
  })
  it('counts back a blank line above a comment, which Mermaid takes with it', () => {
    const src = 'flowchart LR\n  a --> b\n\n  %% the next part\n  c -->>\n\n  d --> e\n  e -->>'
    expect(sourceLine(src, 3)).toBe(5)
    expect(sourceLine(src, 4)).toBe(6)
    expect(sourceLine(src, 6)).toBe(8)
  })
  it('finds a line of the template as Mermaid counts it (9 for the paie line, measured in the app)', () => {
    const lines = reserver.split('\n')
    expect(lines[sourceLine(reserver, 9) - 1]).toContain('paie -->|Payer|')
  })
})
