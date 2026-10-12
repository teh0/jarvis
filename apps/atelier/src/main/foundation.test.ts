import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { commandsOf, parseFoundation } from './foundation'

const template = readFileSync(
  join(import.meta.dirname, '../../../../skills/setup/templates/jarvis.yaml'),
  'utf8',
)

describe('parseFoundation', () => {
  it("reads the setup skill's example", () => {
    const f = parseFoundation(template)
    expect(f.name).toBe('Basta')
    expect(f.parts.map((p) => p.path)).toEqual(['backend', 'app', 'bo'])
    expect(f.parts[1]).toMatchObject({ see: 'simulator', needs: ['backend'], verify: 'flutter test' })
    expect(f.parts[2].url).toBe('http://localhost:3000')
    expect(commandsOf(f, 'install')).toEqual([
      { path: 'app', command: 'flutter pub get' },
      { path: 'bo', command: 'npm ci' },
    ])
  })

  it('refuses what Jarvis could not run', () => {
    expect(() => parseFoundation('parts: [{path: a}]')).toThrow(/name/)
    expect(() => parseFoundation('name: x\nparts: []')).toThrow(/parts/)
    expect(() => parseFoundation('name: x\nparts: [{path: a, see: tv}]')).toThrow(/tv/)
    expect(() => parseFoundation('name: x\nparts: [{path: a, needs: [b]}]')).toThrow(/b/)
  })
})
