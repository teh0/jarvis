import { describe, expect, it } from 'vitest'
import { setupStage, updateRefusal, type MainSync } from './mainSync'

const at = (s: Partial<MainSync> = {}): MainSync => ({ base: 'main', remote: true, current: 'main', behind: 3, ahead: 0, clean: true, setup: null, ...s })

describe('updateRefusal', () => {
  it('lets a clean main that is only behind be fast-forwarded', () => {
    expect(updateRefusal(at())).toBe('')
  })
  it('refuses without a remote, on another branch, over changes, with nothing behind, or commits of its own', () => {
    expect(updateRefusal(at({ remote: false }))).toBe('noRemote')
    expect(updateRefusal(at({ current: 'feat/x' }))).toBe('branch')
    expect(updateRefusal(at({ clean: false }))).toBe('dirty')
    expect(updateRefusal(at({ behind: 0 }))).toBe('upToDate')
    expect(updateRefusal(at({ ahead: 1 }))).toBe('diverged')
  })
  it('says the branch before the changes: on another branch, the changes are not main’s', () => {
    expect(updateRefusal(at({ current: 'feat/x', clean: false }))).toBe('branch')
  })
})

describe('setupStage', () => {
  it('says the PR to open, to merge, then main to update', () => {
    expect(setupStage(null)).toBe('open')
    expect(setupStage(at({ remote: false }))).toBe('local')
    expect(setupStage(at({ setup: { merged: false, url: '' } }))).toBe('open')
    expect(setupStage(at({ setup: { merged: false, url: 'https://github.com/o/r/pull/1' } }))).toBe('merge')
    expect(setupStage(at({ setup: { merged: true, url: '' } }))).toBe('update')
  })
})
