import { crc32, deflateSync } from 'node:zlib'

/**
 * The two file formats the logo's variants need that Electron doesn't write (docs/design/canvas.md): a PNG without an
 * alpha channel — the App Store refuses an app icon with one, and Chromium's PNGs always have it —, and an `.ico`, the
 * favicon's sizes in one file. By hand, a few lines each, rather than an image library.
 */

const chunk = (type: string, data: Buffer): Buffer => {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0)
  return Buffer.concat([head, data, crc])
}

/**
 * A PNG of 8-bit RGB, no alpha, from a bitmap of 4 bytes a pixel (`order`: Electron's `toBitmap()` is BGRA on macOS,
 * a canvas's `getImageData` RGBA). The alpha is dropped as is: the bitmap must be opaque already (drawn on its ground).
 */
export function opaquePng(bitmap: Buffer, width: number, height: number, order: 'bgra' | 'rgba' = 'bgra'): Buffer {
  if (bitmap.length < width * height * 4) throw new Error('bitmap too short')
  const [r, b] = order === 'bgra' ? [2, 0] : [0, 2]
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1)
    raw[row] = 0
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4
      const to = row + 1 + x * 3
      raw[to] = bitmap[from + r]
      raw[to + 1] = bitmap[from + 1]
      raw[to + 2] = bitmap[from + b]
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

/** A PNG's size, read from its header; null when it isn't one. */
export function pngSize(png: Buffer): { width: number; height: number } | null {
  if (png.length < 24 || png.readUInt32BE(0) !== 0x89504e47 || png.toString('ascii', 12, 16) !== 'IHDR') return null
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) }
}

/** An `.ico` holding PNGs (Windows Vista's form, read by every browser): each square PNG one image of its size. */
export function icoFile(pngs: Buffer[]): Buffer {
  const head = Buffer.alloc(6 + 16 * pngs.length)
  head.writeUInt16LE(0, 0)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pngs.length, 4)
  let offset = head.length
  pngs.forEach((png, i) => {
    const size = pngSize(png)
    if (!size) throw new Error('not a PNG')
    const at = 6 + 16 * i
    // 256 and more is written 0.
    head[at] = size.width >= 256 ? 0 : size.width
    head[at + 1] = size.height >= 256 ? 0 : size.height
    head[at + 2] = 0
    head[at + 3] = 0
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(png.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += png.length
  })
  return Buffer.concat([head, ...pngs])
}
