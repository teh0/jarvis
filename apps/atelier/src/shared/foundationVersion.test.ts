import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FOUNDATION_VERSION, foundationVersionOf } from './foundationVersion'

describe("the foundation's version", () => {
  it('reads what jarvis.yaml says, and 1 when it says nothing usable', () => {
    expect(foundationVersionOf(3)).toBe(3)
    expect(foundationVersionOf(undefined)).toBe(1)
    expect(foundationVersionOf('3')).toBe(1)
    expect(foundationVersionOf(0)).toBe(1)
  })

  it('has its line in the foundation skill, every version up to the current one', () => {
    // The versions live beside the skill, read on a revision (skills/foundation/revision.md).
    const skill = readFileSync(join(import.meta.dirname, '../../../../skills/foundation/revision.md'), 'utf8')
    for (let v = 1; v <= FOUNDATION_VERSION; v++) expect(skill).toContain(`**v${v}**`)
    expect(skill).not.toContain(`**v${FOUNDATION_VERSION + 1}**`)
    const template = readFileSync(join(import.meta.dirname, '../../../../skills/foundation/templates/jarvis.yaml'), 'utf8')
    expect(template).toContain(`jarvis: ${FOUNDATION_VERSION}`)
  })
})
