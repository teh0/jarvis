import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { trustFolder } from './trust'

describe('trusting a folder Jarvis made', () => {
  it('adds the folder as trusted and keeps everything else', () => {
    const f = join(mkdtempSync(join(tmpdir(), 'trust-')), 'claude.json')
    writeFileSync(f, JSON.stringify({ theme: 'dark', projects: { '/a': { hasTrustDialogAccepted: true, x: 1 } } }))
    trustFolder('/b', f)
    const c = JSON.parse(readFileSync(f, 'utf8'))
    expect(c.theme).toBe('dark')
    expect(c.projects['/a']).toEqual({ hasTrustDialogAccepted: true, x: 1 })
    expect(c.projects['/b']).toEqual({ hasTrustDialogAccepted: true })
  })

  it('leaves an unreadable config alone', () => {
    const f = join(mkdtempSync(join(tmpdir(), 'trust-')), 'claude.json')
    writeFileSync(f, '{oops')
    trustFolder('/b', f)
    expect(readFileSync(f, 'utf8')).toBe('{oops')
  })
})
