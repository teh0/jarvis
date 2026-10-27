#!/usr/bin/env node
// Takes a screenshot of Jarvis in development, and acts on it before the shot.
//
//   scripts/capture.mjs output.png                        the window as it is
//   scripts/capture.mjs output.png --click "Les tickets"  clicks a text first (alias: --clic)
//   scripts/capture.mjs output.png --js "<expression>"    evaluates JS in the page first
//   scripts/capture.mjs output.png --wait 1500            waits that many ms first (alias: --attendre)
//   scripts/capture.mjs --js "<expression>"               evaluates only, prints the result
//
// The atelier must run with scripts/atelier, which opens the ATELIER_CDP port (9339).
const port = process.env.ATELIER_CDP || '9339'
const args = process.argv.slice(2)
const output = args[0] && !args[0].startsWith('--') ? args.shift() : null
const actions = []
for (let i = 0; i < args.length; i += 2) actions.push([args[i], args[i + 1]])

const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
const page = pages.find((p) => p.type === 'page' && !p.url.startsWith('devtools'))
if (!page) throw new Error('no Jarvis window on port ' + port)
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((ok, ko) => ((ws.onopen = ok), (ws.onerror = ko)))
let n = 0
const pending = new Map()
ws.onmessage = (m) => {
  const r = JSON.parse(m.data)
  if (pending.has(r.id)) pending.get(r.id)(r), pending.delete(r.id)
}
const cdp = (method, params = {}) =>
  new Promise((ok) => {
    const id = ++n
    pending.set(id, ok)
    ws.send(JSON.stringify({ id, method, params }))
  })
const evaluate = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'JS error')
  return r.result?.result?.value
}
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms))

for (const [flag, value] of actions) {
  if (flag === '--click' || flag === '--clic') {
    const ok = await evaluate(`(() => {
      const t = ${JSON.stringify(value)}
      const els = [...document.querySelectorAll('button,a,[role=tab],[role=button],li,div,span')]
      const el = els.find((e) => e.textContent.trim() === t) || els.find((e) => e.textContent.trim().startsWith(t))
      if (!el) return false
      el.click(); return true })()`)
    if (!ok) console.error('not found:', value)
  } else if (flag === '--js') {
    const v = await evaluate(value)
    if (!output) console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2))
  } else if (flag === '--wait' || flag === '--attendre') await pause(Number(value))
  await pause(600)
}

if (output) {
  const r = await cdp('Page.captureScreenshot', { format: 'png' })
  const { writeFileSync } = await import('node:fs')
  writeFileSync(output, Buffer.from(r.result.data, 'base64'))
  console.log(output)
}
ws.close()
