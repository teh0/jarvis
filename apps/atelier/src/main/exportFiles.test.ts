import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { afterAll, describe, expect, it } from 'vitest'
import { designBytes, designFile } from './designFiles'
import { icoFile, opaquePng, pngSize } from './iconFiles'
import { zipFile } from './zipFile'

const root = mkdtempSync(join(tmpdir(), 'design-export-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('a design file read to take it out', () => {
  const project = join(root, 'p')
  mkdirSync(join(project, '.jarvis', 'design', 'logo'), { recursive: true })
  writeFileSync(join(project, '.jarvis', 'design', 'logo', 'logo.svg'), '<svg/>')
  writeFileSync(join(project, '.jarvis', 'design', 'tokens.json'), JSON.stringify({ color: { ink: { $type: 'color', $value: '#111111' } } }))
  writeFileSync(join(project, 'secret.txt'), 'no')
  symlinkSync(join(project, 'secret.txt'), join(project, '.jarvis', 'design', 'leak.txt'))

  it('is read inside .jarvis/design/ only', () => {
    expect(designFile(project, 'logo/logo.svg')).toBe(join(project, '.jarvis', 'design', 'logo', 'logo.svg'))
    expect(designFile(project, '../../secret.txt')).toBeNull()
    expect(designFile(project, '/etc/hosts')).toBeNull()
    expect(designFile(project, 'logo/../../../secret.txt')).toBeNull()
    expect(designFile(project, 'logo')).toBeNull()
    expect(designFile(project, 'nothing.png')).toBeNull()
    expect(designFile(project, 42)).toBeNull()
  })

  it('refuses a link that leads out of the folder', () => {
    expect(designFile(project, 'leak.txt')).toBeNull()
    expect(designBytes(project, 'leak.txt')).toBeNull()
  })

  it('gives a tokens.css not written yet from the tokens.json beside it', () => {
    expect(designBytes(project, 'tokens.css')?.toString()).toContain('--color-ink: #111111')
    expect(designBytes(project, 'logo/tokens.css')).toBeNull()
  })
})

describe('an app icon without alpha', () => {
  it('writes an RGB PNG of the bitmap, the alpha dropped', () => {
    // two pixels, BGRA: pure red then pure blue
    const png = opaquePng(Buffer.from([0, 0, 255, 255, 255, 0, 0, 255]), 2, 1)
    expect(pngSize(png)).toEqual({ width: 2, height: 1 })
    // colour type 2: RGB, no alpha
    expect(png[25]).toBe(2)
    const idat = png.indexOf('IDAT')
    const raw = inflateSync(png.subarray(idat + 4, idat + 4 + png.readUInt32BE(idat - 4)))
    expect([...raw]).toEqual([0, 255, 0, 0, 0, 0, 255])
  })

  it('is read by the system as an image without alpha', () => {
    const file = join(root, 'icon.png')
    writeFileSync(file, opaquePng(Buffer.alloc(16 * 16 * 4, 200), 16, 16))
    const info = execFileSync('sips', ['-g', 'hasAlpha', '-g', 'pixelWidth', file]).toString()
    expect(info).toMatch(/hasAlpha: no/)
    expect(info).toMatch(/pixelWidth: 16/)
  })
})

describe('the favicon', () => {
  it('holds each PNG with its size and where it starts', () => {
    const pngs = [16, 32, 48].map((s) => opaquePng(Buffer.alloc(s * s * 4), s, s))
    const ico = icoFile(pngs)
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 3])
    let offset = 6 + 16 * 3
    pngs.forEach((png, i) => {
      const at = 6 + 16 * i
      expect([ico[at], ico[at + 1]]).toEqual([[16, 32, 48][i], [16, 32, 48][i]])
      expect(ico.readUInt32LE(at + 8)).toBe(png.length)
      expect(ico.readUInt32LE(at + 12)).toBe(offset)
      expect(ico.subarray(offset, offset + png.length).equals(png)).toBe(true)
      offset += png.length
    })
    const file = join(root, 'favicon.ico')
    writeFileSync(file, ico)
    expect(execFileSync('file', [file]).toString()).toMatch(/MS Windows icon resource - 3 icons/)
  })

  it('refuses what is not a PNG', () => {
    expect(() => icoFile([Buffer.from('nope')])).toThrow()
  })
})

describe('a zip made in memory', () => {
  it('opens with unzip: every entry, its folders, its bytes', () => {
    const big = Buffer.from('a'.repeat(5000))
    const file = join(root, 'out.zip')
    writeFileSync(file, zipFile([
      { path: 'moodboard/board.html', data: big },
      { path: 'moodboard/world/à b.jpg', data: Buffer.from([1, 2, 3]) },
      { path: 'tokens.css', data: Buffer.from(':root{}') },
    ]))
    const list = execFileSync('unzip', ['-Z1', file]).toString().trim().split('\n')
    expect(list).toEqual(['moodboard/board.html', 'moodboard/world/à b.jpg', 'tokens.css'])
    expect(execFileSync('unzip', ['-p', file, 'moodboard/board.html']).equals(big)).toBe(true)
    expect(execFileSync('unzip', ['-p', file, 'tokens.css']).toString()).toBe(':root{}')
    expect(execFileSync('unzip', ['-t', file]).toString()).toMatch(/No errors detected/)
  })
})
