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

/** Prints « change » each time the clipboard changes; nothing in between. */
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

export function watchClipboardImages(onImage: (s: Screenshot) => void): () => void {
  // The same image copied again is not news.
  let lastHash = ''
  const check = (): void => {
    if (!clipboard.availableFormats().some((f) => f.startsWith('image/'))) return
    const img = clipboard.readImage()
    if (img.isEmpty()) return
    const png = img.toPNG()
    const hash = createHash('sha1').update(png).digest('hex')
    if (hash === lastHash || png.length > MAX_BYTES) return
    lastHash = hash
    onImage({ name: 'clipboard.png', mediaType: 'image/png', data: png.toString('base64'), copied: true })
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
