import { describe, expect, it } from 'vitest'
import { designPath, isMark, isPhone, projectPath, visualKind, visualPaths, MAX_VISUALS } from './questionVisuals'
import { lookOf } from './questionForms.mjs'

describe("a question's pictures", () => {
  it('reads each option’s visuals once, trimmed, the empty ones left out', () => {
    expect(visualPaths({ options: [{ visuals: ['a.svg', ' b.png '] }, { visuals: ['a.svg', '', 3] }, {}] })).toEqual(['a.svg', 'b.png'])
    expect(visualPaths({ options: [{ visuals: Array.from({ length: 40 }, (_, i) => `${i}.png`) }] })).toHaveLength(MAX_VISUALS)
  })
  it('takes a path from the project’s root, an absolute one only under its roots, never a way up', () => {
    const roots = ['/p/app', '/w/app/feat']
    expect(projectPath('./.jarvis/design/logo/a.svg', roots)).toBe('.jarvis/design/logo/a.svg')
    expect(projectPath('/p/app/assets/x.png', roots)).toBe('assets/x.png')
    expect(projectPath('/w/app/feat/.jarvis/design/a.svg', roots)).toBe('.jarvis/design/a.svg')
    expect(projectPath('/p/application/x.png', roots)).toBeNull()
    expect(projectPath('/etc/hosts', roots)).toBeNull()
    expect(projectPath('../other/x.png', roots)).toBeNull()
    expect(projectPath('a/../../x.png', roots)).toBeNull()
    expect(projectPath('', roots)).toBeNull()
  })
  it('shows an image from anywhere in the project, a page only from its design', () => {
    expect(visualKind('assets/logo.png')).toBe('image')
    expect(visualKind('.jarvis/design/screens/a.html')).toBe('html')
    expect(visualKind('public/index.html')).toBeNull()
    expect(visualKind('README.md')).toBeNull()
    expect(designPath('.jarvis/design/logo/a.svg')).toBe('logo/a.svg')
    expect(designPath('assets/a.svg')).toBeNull()
  })
  it('knows a mark and a phone’s screen', () => {
    expect(isMark('logo/a.SVG')).toBe(true)
    expect(isMark('photo.jpg')).toBe(false)
    expect(isPhone({ kind: 'html', width: 390, height: 844 })).toBe(true)
    expect(isPhone({ kind: 'html', width: 1440, height: 900 })).toBe(false)
  })
  it('draws a question with pictures as pictures, before any other look', () => {
    expect(lookOf({ options: [{ visuals: ['a.svg'], stacks: ['Flutter'] }] })).toBe('visual')
    expect(lookOf({ options: [{ visuals: [] }] })).toBe('text')
  })
})
