import { mkdirSync, mkdtempSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { MAX_GALLERY_BYTES } from '../shared/gallery.mjs'
import { isPrivateAddress, pictureAt, pictureName, type PictureReach } from './picture.js'

/** What a click on « Garder dans la galerie » may read of a picture: bounded in place and in size, before reading. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const root = mkdtempSync(join(tmpdir(), 'picture-'))
const project = join(root, 'project')
const elsewhere = join(root, 'elsewhere')
mkdirSync(project)
mkdirSync(elsewhere)
writeFileSync(join(project, 'capture.png'), PNG)
writeFileSync(join(elsewhere, 'secret.png'), PNG)
symlinkSync(join(elsewhere, 'secret.png'), join(project, 'link.png'))
const reach = (over: Partial<PictureReach> = {}): PictureReach => ({ folders: [project], internal: vi.fn(), ...over })

describe('a picture kept from the conversation', () => {
  it('is read from the folders the conversation can show, by its path or its file address', async () => {
    expect([...(await pictureAt(join(project, 'capture.png'), reach()))]).toEqual([...PNG])
    expect([...(await pictureAt(`file://${join(project, 'capture.png')}`, reach()))]).toEqual([...PNG])
  })

  it('is refused outside them, a link out of them included', async () => {
    await expect(pictureAt(join(elsewhere, 'secret.png'), reach())).rejects.toThrow(/outside/)
    await expect(pictureAt(join(project, 'link.png'), reach())).rejects.toThrow(/outside/)
    await expect(pictureAt(join(project, '..', 'elsewhere', 'secret.png'), reach())).rejects.toThrow(/outside/)
  })

  it('is refused over the cap before its bytes are read', async () => {
    const big = join(project, 'big.png')
    writeFileSync(big, '')
    truncateSync(big, MAX_GALLERY_BYTES + 1)
    await expect(pictureAt(big, reach())).rejects.toThrow(/15 MB/)
    await expect(pictureAt(`data:image/png;base64,${'A'.repeat(Math.ceil(((MAX_GALLERY_BYTES + 3) * 4) / 3))}`, reach())).rejects.toThrow(/15 MB/)
  })

  it("reads a data address and Jarvis's own address", async () => {
    expect([...(await pictureAt(`data:image/png;base64,${Buffer.from(PNG).toString('base64')}`, reach()))]).toEqual([...PNG])
    const internal = vi.fn(async () => new Response(PNG))
    expect([...(await pictureAt('atelier://demo/4', reach({ internal })))]).toEqual([...PNG])
    expect(internal).toHaveBeenCalledWith('atelier://demo/4')
  })

  it('never reaches this Mac or a private network from the web', async () => {
    const web = vi.fn(async () => new Response(PNG))
    for (const src of ['http://127.0.0.1/a.png', 'http://localhost/a.png', 'http://192.168.1.1/a.png', 'http://10.0.0.2/a.png', 'http://169.254.169.254/a.png', 'http://[::1]/a.png'])
      await expect(pictureAt(src, reach({ fetch: web }))).rejects.toThrow(/private network/)
    expect(web).not.toHaveBeenCalled()
    expect(isPrivateAddress('::ffff:10.0.0.1')).toBe(true)
    expect(isPrivateAddress('93.184.216.34')).toBe(false)
  })

  it('follows a redirection only to a public host', async () => {
    const web = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/a.png' } }))
    await expect(pictureAt('http://93.184.216.34/a.png', reach({ fetch: web }))).rejects.toThrow(/private network/)
    expect(web).toHaveBeenCalledTimes(1)
  })

  it('stops reading the web past the cap, announced or not', async () => {
    const announced = vi.fn(async () => new Response(PNG, { headers: { 'content-length': String(MAX_GALLERY_BYTES + 1) } }))
    await expect(pictureAt('http://93.184.216.34/a.png', reach({ fetch: announced }))).rejects.toThrow(/15 MB/)
    let sent = 0
    const endless = new ReadableStream<Uint8Array>({
      pull(c) {
        sent += 1 << 20
        c.enqueue(new Uint8Array(1 << 20))
      },
    })
    const streamed = vi.fn(async () => new Response(endless))
    await expect(pictureAt('http://93.184.216.34/a.png', reach({ fetch: streamed }))).rejects.toThrow(/15 MB/)
    expect(sent).toBeLessThan(MAX_GALLERY_BYTES + (3 << 20))
  })

  it('gives up on a web picture that takes too long', async () => {
    const slow = vi.fn((_u: unknown, init?: RequestInit) => new Promise<Response>((_, fail) => init?.signal?.addEventListener('abort', () => fail(init.signal?.reason))))
    await expect(pictureAt('http://93.184.216.34/a.png', reach({ fetch: slow as unknown as typeof fetch, timeoutMs: 20 }))).rejects.toThrow()
  })
})

describe('the name a downloaded picture is proposed under', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
  it('keeps its own file name when its address has one', () => {
    expect(pictureName('/tmp/captures/accueil.png', 'Accueil', png)).toBe('accueil.png')
    expect(pictureName('atelier://picture/?path=%2Ftmp%2Fmoodboard%20v2.jpg', 'x', jpg)).toBe('moodboard v2.jpg')
    expect(pictureName('https://example.com/a/b/hero.webp?w=800', 'x', png)).toBe('hero.webp')
  })
  it('names a picture without a file by what it shows, its kind read from its bytes', () => {
    expect(pictureName('data:image/jpeg;base64,AAAA', 'Écran / paywall', jpg)).toBe('Écran paywall.jpg')
    expect(pictureName('atelier://demo/4', 'Démo', png)).toBe('Démo.png')
    expect(pictureName('data:,', '', png)).toBe('image.png')
  })
})
