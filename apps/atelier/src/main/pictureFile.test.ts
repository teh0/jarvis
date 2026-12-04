import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pictureFileResponse } from './questionVisuals.js'

const root = mkdtempSync(join(tmpdir(), 'picture-'))
const project = join(root, 'project')
const elsewhere = join(root, 'elsewhere')
mkdirSync(join(project, '.git'), { recursive: true })
mkdirSync(elsewhere)
writeFileSync(join(project, 'shot.png'), 'png')
writeFileSync(join(project, '.git', 'leak.png'), 'png')
writeFileSync(join(project, 'notes.txt'), 'text')
writeFileSync(join(elsewhere, 'secret.png'), 'png')
symlinkSync(join(elsewhere, 'secret.png'), join(project, 'link.png'))

const ask = (path: string, max = 1024): Response => pictureFileResponse(new URL(`atelier://picture/?path=${encodeURIComponent(path)}`), [project], max)

describe('a picture on the Mac written in a message', () => {
  it('shows an image inside the folders a conversation can show', async () => {
    const r = ask(join(project, 'shot.png'))
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toBe('image/png')
    expect(await r.text()).toBe('png')
  })

  it('refuses what is not an image, what lies outside — a link followed too —, a .git, and a picture too big', () => {
    expect(ask(join(project, 'notes.txt')).status).toBe(403)
    expect(ask(join(elsewhere, 'secret.png')).status).toBe(403)
    expect(ask(join(project, 'link.png')).status).toBe(403)
    expect(ask(join(project, '.git', 'leak.png')).status).toBe(403)
    expect(ask(join(project, 'shot.png'), 2).status).toBe(403)
    expect(ask('shot.png').status).toBe(403)
  })

  it('says a missing picture is missing', () => {
    expect(ask(join(project, 'gone.png')).status).toBe(404)
  })
})
