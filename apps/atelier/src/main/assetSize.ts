/**
 * The size a design asset gives itself, read from its first bytes, so the canvas lays it out before drawing it: an
 * image's pixels (PNG, JPEG, GIF, WebP, SVG), a page's viewport as its `<meta name="viewport">` declares it.
 */

type Size = { width: number; height: number }

/** An image's pixels from its header; null when the format or the file isn't one we read. */
export function imageSize(b: Buffer): Size | null {
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
  if (b.length >= 10 && b.toString('ascii', 0, 3) === 'GIF') return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) }
  if (b.length >= 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = b.toString('ascii', 12, 16)
    if (chunk === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) }
    if (chunk === 'VP8L') {
      const bits = b.readUInt32LE(21)
      return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) }
    }
    if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    // JPEG: walk the segments to the frame's header (SOF0–SOF15, not DHT, JPG, DAC).
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null
      const marker = b[i + 1]
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) }
      i += 2 + b.readUInt16BE(i + 2)
    }
    return null
  }
  const head = b.toString('utf8', 0, Math.min(b.length, 4096))
  const svg = /<svg\b[^>]*>/i.exec(head)?.[0]
  if (svg) {
    const attr = (n: string): number => Number(new RegExp(`\\s${n}\\s*=\\s*["']?([\\d.]+)(px)?["'\\s>]`, 'i').exec(svg)?.[1] ?? NaN)
    const [w, h] = [attr('width'), attr('height')]
    if (w > 0 && h > 0) return { width: Math.round(w), height: Math.round(h) }
    const box = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg)
    if (box) return { width: Math.round(Number(box[1])), height: Math.round(Number(box[2])) }
  }
  return null
}

/**
 * A page's size from its viewport meta: `width=390` is a phone's screen (844 high), up to a tablet's, else a desktop
 * page; a `height=` given is kept. Null for `device-width` or no meta: the canvas's default stands.
 */
export function pageSize(head: string): Size | null {
  const meta = /<meta\s[^>]*name\s*=\s*["']viewport["'][^>]*>/i.exec(head)?.[0]
  const content = meta && /content\s*=\s*["']([^"']*)["']/i.exec(meta)?.[1]
  const width = Number(content && /(?:^|[\s,])width\s*=\s*(\d+)/i.exec(content)?.[1])
  if (!width) return null
  const height = Number(content && /(?:^|[\s,])height\s*=\s*(\d+)/i.exec(content)?.[1])
  return { width, height: height || (width <= 500 ? 844 : width <= 1100 ? 1180 : 900) }
}
