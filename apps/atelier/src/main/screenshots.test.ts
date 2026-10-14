import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { freshCapture } from './screenshots.js'

describe('a capture offered to the conversation', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shots-'))
  const png = join(dir, 'Capture.png')
  writeFileSync(png, Buffer.from([0x89, 0x50, 0x4e, 0x47]))

  it('is read when it was just taken, as base64 with its type', () => {
    expect(freshCapture(png)).toMatchObject({ name: 'Capture.png', mediaType: 'image/png', data: 'iVBORw==' })
  })

  it('is left alone when old, or not an image the conversation takes', () => {
    expect(freshCapture(png, Date.now() + 60_000)).toBeNull()
    const heic = join(dir, 'Capture.heic')
    writeFileSync(heic, 'x')
    expect(freshCapture(heic)).toBeNull()
  })
})
