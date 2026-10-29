// Jarvis.app's icon (build/icon.png): Jarvis's face as the app draws it (components/ui/jarvis-mark.tsx) — its shell
// cut in its team's colours — on a Mac icon's grid, a plate of 824 px in 1024, read from a running Jarvis so the icon
// is exactly the mark, never a second drawing of it.
// Usage: with a Jarvis started with ATELIER_CDP (pnpm dev), `node scripts/icon.mjs [port, 9341 by default]`.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const port = process.argv[2] ?? '9341'
const out = fileURLToPath(new URL('../build/icon.png', import.meta.url))
const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
const page = pages.find((p) => p.type === 'page' && !p.url.startsWith('devtools'))
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((ok) => (ws.onopen = ok))
let n = 0
const waiting = new Map()
ws.onmessage = (m) => {
  const r = JSON.parse(m.data)
  if (r.id && waiting.has(r.id)) waiting.get(r.id)(r), waiting.delete(r.id)
}
const send = (method, params = {}) => new Promise((ok) => { const id = ++n; waiting.set(id, ok); ws.send(JSON.stringify({ id, method, params })) })
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value

// The page's own mark, alone on a transparent 1024 grid (512 CSS px at a ratio of 2), its eyes open, nothing turning.
const ratio = await evaluate(`(() => {
  const mark = [...document.querySelectorAll('svg.agent-face')].find((s) => s.querySelector('.agent-face-slice'))
  if (!mark) return 0
  const stage = document.createElement('div')
  stage.id = 'icon-stage'
  stage.style.cssText = 'position:fixed;left:0;top:0;width:512px;height:512px;display:grid;place-items:center;visibility:visible;z-index:2147483647'
  // A copy with its own ids: its gradients and clip must not resolve to the hidden original's.
  let html = mark.outerHTML
  for (const e of mark.querySelectorAll('[id]')) html = html.replaceAll(e.id, 'icon-' + e.id)
  const holder = document.createElement('div')
  holder.innerHTML = html
  const copy = holder.firstElementChild
  copy.setAttribute('width', '412'); copy.setAttribute('height', '412')
  copy.style.filter = 'drop-shadow(0 6px 10px rgba(0,0,0,.35))'
  copy.querySelectorAll('*').forEach((e) => (e.style.animation = 'none'))
  stage.appendChild(copy)
  document.body.style.visibility = 'hidden'
  document.documentElement.style.background = document.body.style.background = 'transparent'
  document.body.appendChild(stage)
  return devicePixelRatio
})()`)
if (!ratio) throw new Error('No Jarvis mark on the page: open the home first.')
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 512, height: 512, scale: 2 / ratio } })
await send('Emulation.setDefaultBackgroundColorOverride', {})
await evaluate(`document.getElementById('icon-stage').remove(); document.body.style.visibility = document.body.style.background = document.documentElement.style.background = ''`)
writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
console.log('icon', out)
process.exit(0)
