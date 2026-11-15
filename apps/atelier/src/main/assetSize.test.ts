import { describe, expect, it } from 'vitest'
import { imageSize, pageSize } from './assetSize.js'

const png = (w: number, h: number): Buffer => {
  const b = Buffer.alloc(24)
  b.writeUInt32BE(0x89504e47, 0)
  b.writeUInt32BE(w, 16)
  b.writeUInt32BE(h, 20)
  return b
}

describe("a design asset's own size", () => {
  it('reads a PNG, a GIF, a JPEG and an SVG from their first bytes', () => {
    expect(imageSize(png(1200, 800))).toEqual({ width: 1200, height: 800 })
    const gif = Buffer.from('GIF89a\x40\x01\xf0\x00', 'latin1')
    expect(imageSize(gif)).toEqual({ width: 320, height: 240 })
    // SOI, an APP0 of 4 bytes, then SOF0: height 300, width 400.
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0, 0, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x2c, 0x01, 0x90, 0x03])
    expect(imageSize(jpeg)).toEqual({ width: 400, height: 300 })
    expect(imageSize(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="32">'))).toEqual({ width: 64, height: 32 })
    expect(imageSize(Buffer.from('<svg viewBox="0 0 1600 900">'))).toEqual({ width: 1600, height: 900 })
    expect(imageSize(Buffer.from('hello'))).toBeNull()
  })

  it("reads a page's viewport: a phone, a tablet, a desktop, a height given; nothing for device-width", () => {
    const meta = (c: string): string => `<head><meta name="viewport" content="${c}"></head>`
    expect(pageSize(meta('width=390, initial-scale=1'))).toEqual({ width: 390, height: 844 })
    expect(pageSize(meta('width=820'))).toEqual({ width: 820, height: 1180 })
    expect(pageSize(meta('width=1440'))).toEqual({ width: 1440, height: 900 })
    expect(pageSize(meta('width=1280, height=720'))).toEqual({ width: 1280, height: 720 })
    expect(pageSize(meta('width=device-width'))).toBeNull()
    expect(pageSize('<p>no head</p>')).toBeNull()
  })
})
