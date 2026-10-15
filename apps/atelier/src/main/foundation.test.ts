import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseFoundation } from './foundation'

const template = readFileSync(
  join(import.meta.dirname, '../../../../skills/foundation/templates/jarvis.yaml'),
  'utf8',
)

describe('parseFoundation', () => {
  it("reads the foundation skill's example: what the repo can't say", () => {
    const f = parseFoundation(template)
    expect(f.repos).toEqual([{ name: 'infra', github: 'Les-Ignobles/basta-infra', role: 'Terraform and the Kubernetes manifests' }])
    expect(f.figma).toEqual([{ name: 'App', url: 'https://www.figma.com/design/<key>/<name>' }])
    expect(f.parts).toEqual([])
  })

  it('reads an older file that still lists parts, and refuses nothing in it', () => {
    const f = parseFoundation('name: Basta\nparts:\n  - {path: bo, see: browser, url: "http://localhost:3000", run: npm run dev}\n  - {path: x, see: tv}\n  - {role: no path}\n')
    expect(f.name).toBe('Basta')
    expect(f.parts.map((p) => [p.path, p.see, p.url])).toEqual([
      ['bo', 'browser', 'http://localhost:3000'],
      ['x', 'none', ''],
    ])
    expect(parseFoundation('').parts).toEqual([])
  })
})
