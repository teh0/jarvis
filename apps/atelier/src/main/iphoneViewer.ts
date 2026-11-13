import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { wdaClient } from '../shared/iphone.mjs'

/**
 * The iPhone in Jarvis's tool area: a page served on the Mac, which the panel's browser opens like a simulator's
 * stream. It shows WDA's live video, and a click or a drag on it is a tap or a swipe on the phone: the person takes
 * over from where the session is, without picking the phone up.
 */

let server: Server | null = null

/** The page: the stream fitted to the panel, reloaded when the phone drops it; a gesture sent as fractions of it. */
const page = (stream: string): string => `<!doctype html>
<html><head><meta charset="utf-8"><title>iPhone</title><style>
html,body{margin:0;height:100%;background:#111113;overflow:hidden}
body{display:flex;align-items:center;justify-content:center}
img{max-width:calc(100% - 24px);max-height:calc(100% - 24px);border-radius:28px;cursor:pointer;user-select:none;-webkit-user-drag:none}
</style></head><body><img id="s" alt="" draggable="false"><script>
const s = document.getElementById('s')
const load = () => { s.src = ${JSON.stringify(stream)} + '/?t=' + Date.now() }
s.onerror = () => setTimeout(load, 1500)
load()
let from = null
const at = (e) => { const r = s.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height } }
s.addEventListener('pointerdown', (e) => { from = at(e) })
s.addEventListener('pointerup', (e) => {
  if (!from) return
  const to = at(e)
  fetch('/touch', { method: 'POST', body: JSON.stringify({ from, to }) })
  from = null
})
</script></body></html>`

/** Serves the page for this WDA; its address, local. */
export function startViewer(stream: string, wdaUrl: string): Promise<string> {
  stopViewer()
  const wda = wdaClient(wdaUrl, 15000)
  let size: { width: number; height: number } | null = null
  const s = createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/touch') {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        void (async () => {
          try {
            const { from, to } = JSON.parse(body) as { from: { x: number; y: number }; to: { x: number; y: number } }
            size ??= (await wda.screen()).screenSize
            const p = (f: { x: number; y: number }): { x: number; y: number } => ({ x: Math.round(f.x * size!.width), y: Math.round(f.y * size!.height) })
            // The person's own gesture: theirs to decide, no guard on what it touches.
            if (Math.hypot(to.x - from.x, to.y - from.y) < 0.02) await wda.tap(p(to).x, p(to).y)
            else await wda.swipe(p(from), p(to), 300)
            res.writeHead(204).end()
          } catch {
            res.writeHead(502).end()
          }
        })()
      })
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page(stream))
  })
  server = s
  return new Promise((resolve) => s.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(s.address() as AddressInfo).port}/`)))
}

export function stopViewer(): void {
  server?.close()
  server = null
}
