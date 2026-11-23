import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { clipboard } from 'electron'
import type { Screenshot } from './screenshots.js'

/**
 * An image that lands in the clipboard, offered to the conversation like a capture (Theo,
 * 2026-10-14): a screenshot copied on the iPhone (Handoff's universal clipboard), or taken to the
 * clipboard on the Mac (⌃⌘⇧4). macOS counts every copy (`NSPasteboard.changeCount`); a small
 * script, always running and idle between two copies, says when the count moves — the clipboard is
 * read only then, and only an image is offered.
 */

/** Prints "change" each time the clipboard changes; nothing in between. */
const WATCH = `ObjC.import('AppKit')
const pb = $.NSPasteboard.generalPasteboard
let last = pb.changeCount
while (true) {
  delay(0.3)
  const n = pb.changeCount
  if (n !== last) { last = n; console.log('change') }
}`

/** Past this, it isn't sent to the conversation (an API image limit). */
const MAX_BYTES = 5 * 1024 * 1024
/** A photo's long side brought to this: the AI sees no more, and a 12 MP photo as PNG is past the limit. */
const LONG_SIDE = 2048

export function watchClipboardImages(onImage: (s: Screenshot) => void): () => void {
  // The same image copied again is not news.
  let lastHash = ''
  const check = (): void => {
    if (!clipboard.availableFormats().some((f) => f.startsWith('image/'))) return
    const img = clipboard.readImage()
    if (img.isEmpty()) return
    const png = img.toPNG()
    const hash = createHash('sha1').update(png).digest('hex')
    if (hash === lastHash) return
    lastHash = hash
    if (png.length <= MAX_BYTES) return onImage({ name: 'clipboard.png', mediaType: 'image/png', data: png.toString('base64'), copied: true })
    // A photo (Theo, 2026-11-23: a photo copied on the iPhone no longer came): once past the limit it was dropped in
    // silence; brought down to its long side and as JPEG, it fits.
    const { width, height } = img.getSize()
    const scaled = Math.max(width, height) > LONG_SIDE ? img.resize(width >= height ? { width: LONG_SIDE, quality: 'good' } : { height: LONG_SIDE, quality: 'good' }) : img
    const jpeg = scaled.toJPEG(85)
    if (jpeg.length <= MAX_BYTES) onImage({ name: 'clipboard.jpg', mediaType: 'image/jpeg', data: jpeg.toString('base64'), copied: true })
  }
  let watcher: ReturnType<typeof spawn> | null = null
  try {
    watcher = spawn('osascript', ['-l', 'JavaScript', '-e', WATCH], { stdio: ['ignore', 'ignore', 'pipe'] })
    // console.log of a JavaScript osascript goes to stderr, unbuffered.
    watcher.stderr?.on('data', () => setTimeout(check, 100))
    watcher.on('error', () => {
      /* no osascript: no offer from the clipboard, nothing else changes */
    })
  } catch {
    /* idem */
  }
  return () => watcher?.kill()
}
