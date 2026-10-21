import { execFile } from 'node:child_process'
import * as pty from 'node-pty'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'

/**
 * The screenshots the person takes, offered to the conversation (Theo, 2026-10-14): it is the
 * capture itself that counts, wherever macOS saves it. Spotlight marks every screen capture
 * (`kMDItemIsScreenCapture`); the captures made in the last seconds are offered above the chat's input.
 */

export type Screenshot = { name: string; mediaType: string; data: string; /** an image copied rather than a capture saved */ copied?: boolean }

const TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.heic': 'image/heic' }
/** Made within this many milliseconds: just taken. */
const FRESH = 30_000
/** Past this, it isn't sent to the conversation (an API image limit). */
const MAX_BYTES = 5 * 1024 * 1024
const QUERY = 'kMDItemIsScreenCapture == 1'

/** A capture's file, read, if it was just made and can go to the conversation. */
export function freshCapture(path: string, now = Date.now()): Screenshot | null {
  const mediaType = TYPES[extname(path).toLowerCase()]
  if (!mediaType || mediaType === 'image/heic' || !existsSync(path)) return null
  const st = statSync(path)
  if (!st.isFile() || st.size === 0 || st.size > MAX_BYTES || now - st.birthtimeMs > FRESH) return null
  return { name: path.split('/').pop() ?? '', mediaType, data: readFileSync(path).toString('base64') }
}

/** The captures Spotlight knows that were made in the last seconds. */
function recentCaptures(): Promise<string[]> {
  return new Promise((resolve) => {
    // By the date Spotlight added it: macOS 26 leaves a capture's kMDItemFSCreationDate at 1970, so nothing
    // matched (Theo, 2026-10-19: « le screen n'est plus proposé »). freshCapture checks the file's own date.
    execFile('mdfind', [`${QUERY} && kMDItemDateAdded >= $time.now(-${FRESH / 1000})`], { encoding: 'utf8' }, (e, out) =>
      resolve(e ? [] : out.split('\n').filter(Boolean)),
    )
  })
}

/**
 * Follow the captures: each new one goes to `onCapture` once. Spotlight says when (`mdfind -live`,
 * pushed as soon as it indexes a capture), then is asked for those of the last half-minute. The
 * live query runs under a pseudo-terminal (node-pty, as the terminals do): piped, it holds its
 * output back and says nothing. A slow look every ten seconds covers a missed signal. Spotlight indexes a file a moment
 * after it is written — and, with the floating thumbnail on, macOS writes it once the thumbnail goes.
 */
export function watchScreenshots(onCapture: (s: Screenshot) => void): () => void {
  const seen = new Set<string>()
  let ready = false
  let looking = false
  const look = async (): Promise<void> => {
    if (looking) return
    looking = true
    try {
      const paths = await recentCaptures()
      // Those already there when Jarvis starts are not news.
      if (!ready) {
        paths.forEach((p) => seen.add(p))
        ready = true
        return
      }
      for (const path of paths) {
        if (seen.has(path)) continue
        const s = freshCapture(path)
        if (!s) continue
        seen.add(path)
        onCapture(s)
      }
    } finally {
      looking = false
    }
  }
  void look()
  let live: pty.IPty | null = null
  try {
    live = pty.spawn('mdfind', ['-live', QUERY], { cols: 80, rows: 4, env: process.env as Record<string, string> })
    live.onData(() => void look())
  } catch {
    /* no pseudo-terminal: the slow look alone */
  }
  const timer = setInterval(() => void look(), 10_000)
  return () => {
    clearInterval(timer)
    live?.kill()
  }
}
