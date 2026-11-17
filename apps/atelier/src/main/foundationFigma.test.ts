import { describe, expect, it } from 'vitest'
import { addFigmaEntry, removeFigmaEntry } from './foundationFigma'
import { parseFoundation } from './foundation'

const FILE = `# The foundation: what the repo can't say.
name: Tidepool
jarvis: 3

repos:
  - name: api   # the back
    github: les-ignobles/tidepool-api
    role: "API: Node"

figma:
  # the client's design
  - name: Tidepool — UI
    url: https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI
    note: Design validé par le client, il fait foi
  - name: Logo
    url: https://www.figma.com/design/LoGo1/Logo

base: dev
`
const ui = { name: 'Icônes', url: 'https://www.figma.com/design/Ic0n/Icones', note: '' }

describe('the Figma links in jarvis.yaml', () => {
  it('adds one at the end of figma:, every other line kept byte for byte', () => {
    const after = addFigmaEntry(FILE, ui)
    expect(after).toBe(FILE.replace('Logo\n\nbase', 'Logo\n  - name: Icônes\n    url: https://www.figma.com/design/Ic0n/Icones\n\nbase'))
    expect(parseFoundation(after).figma.map((f) => f.name)).toEqual(['Tidepool — UI', 'Logo', 'Icônes'])
    // The same url twice: one entry.
    expect(addFigmaEntry(after, { ...ui, name: 'Autre' })).toBe(after)
  })

  it('quotes what YAML would misread, and keeps a note', () => {
    const after = addFigmaEntry('name: X\n', { name: 'App: v2 #1', url: 'https://www.figma.com/design/K/x', note: 'Refonte : l’existant' })
    expect(after).toBe('name: X\nfigma:\n  - name: "App: v2 #1"\n    url: https://www.figma.com/design/K/x\n    note: "Refonte : l’existant"\n')
    expect(parseFoundation(after).figma).toEqual([{ name: 'App: v2 #1', url: 'https://www.figma.com/design/K/x', note: 'Refonte : l’existant' }])
    // A file without a last newline, an empty file.
    expect(addFigmaEntry('name: X', ui)).toBe('name: X\nfigma:\n  - name: Icônes\n    url: https://www.figma.com/design/Ic0n/Icones\n')
    expect(parseFoundation(addFigmaEntry('', ui)).figma).toHaveLength(1)
  })

  it('follows the list’s own indentation', () => {
    const flat = 'figma:\n- name: A\n  url: https://www.figma.com/design/A/a\n'
    expect(addFigmaEntry(flat, ui)).toBe(`${flat}- name: Icônes\n  url: https://www.figma.com/design/Ic0n/Icones\n`)
  })

  it('fills an empty figma: without touching the rest', () => {
    for (const empty of ['name: X\nfigma:\nbase: dev\n', 'name: X\nfigma: []\nbase: dev\n']) {
      const f = parseFoundation(addFigmaEntry(empty, ui))
      expect(f.figma.map((x) => x.url)).toEqual([ui.url])
      expect([f.name, f.base]).toEqual(['X', 'dev'])
    }
  })

  it('takes one out by its url, its lines only; the key goes with the last', () => {
    const one = removeFigmaEntry(FILE, 'https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI')
    expect(one).toBe(FILE.replace(/ {2}- name: Tidepool — UI\n.*\n.*\n/, ''))
    const none = removeFigmaEntry(one, 'https://www.figma.com/design/LoGo1/Logo')
    expect(parseFoundation(none).figma).toEqual([])
    expect(none).not.toContain('figma:')
    expect(none).toContain('# the back')
    expect(parseFoundation(none).base).toBe('dev')
    expect(removeFigmaEntry(FILE, 'https://www.figma.com/design/Nope/x')).toBe(FILE)
  })

  it('refuses a file that doesn’t parse, rather than writing over it', () => {
    expect(() => addFigmaEntry('figma: [\n', ui)).toThrow(/ne se lit pas/)
    expect(() => addFigmaEntry('- a\n- b\n', ui)).toThrow()
  })
})
