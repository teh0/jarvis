import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readyForTerminal, trustFolder } from './trust'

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

describe('a config ready for a terminal nobody watches', () => {
  it('answers the first-run questions and trusts the folder, keeping the rest', () => {
    const f = join(mkdtempSync(join(tmpdir(), 'trust-')), 'claude.json')
    writeFileSync(f, JSON.stringify({ oauthAccount: { a: 1 }, theme: 'light' }))
    readyForTerminal(['/p', '/extra'], f)
    const c = JSON.parse(readFileSync(f, 'utf8'))
    expect(c).toEqual({ oauthAccount: { a: 1 }, theme: 'light', hasCompletedOnboarding: true, projects: { '/p': { hasTrustDialogAccepted: true }, '/extra': { hasTrustDialogAccepted: true } } })
  })

  it('makes a config that is not there yet', () => {
    const f = join(mkdtempSync(join(tmpdir(), 'trust-')), 'claude.json')
    readyForTerminal(['/p'], f)
    expect(JSON.parse(readFileSync(f, 'utf8')).theme).toBe('dark')
  })
})
