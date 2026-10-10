#!/usr/bin/env node
// Photographie l'atelier en développement, et y agit avant la photo.
//
//   scripts/capture.mjs sortie.png                       la fenêtre telle quelle
//   scripts/capture.mjs sortie.png --clic "Les tickets"  clique sur un texte d'abord
//   scripts/capture.mjs sortie.png --js "<expression>"   évalue du JS dans la page d'abord
//   scripts/capture.mjs --js "<expression>"              évalue seulement, affiche le résultat
//
// L'atelier doit tourner avec scripts/atelier, qui ouvre le port ATELIER_CDP (9339).
const port = process.env.ATELIER_CDP || '9339'
const args = process.argv.slice(2)
const sortie = args[0] && !args[0].startsWith('--') ? args.shift() : null
const actions = []
for (let i = 0; i < args.length; i += 2) actions.push([args[i], args[i + 1]])

const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
const page = pages.find((p) => p.type === 'page' && !p.url.startsWith('devtools'))
if (!page) throw new Error("pas de fenêtre d'atelier sur le port " + port)
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((ok, ko) => ((ws.onopen = ok), (ws.onerror = ko)))
let n = 0
const attente = new Map()
ws.onmessage = (m) => {
  const r = JSON.parse(m.data)
  if (attente.has(r.id)) attente.get(r.id)(r), attente.delete(r.id)
}
const cdp = (method, params = {}) =>
  new Promise((ok) => {
    const id = ++n
    attente.set(id, ok)
    ws.send(JSON.stringify({ id, method, params }))
  })
const evaluer = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'erreur JS')
  return r.result?.result?.value
}
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms))

for (const [quoi, valeur] of actions) {
  if (quoi === '--clic') {
    const ok = await evaluer(`(() => {
      const t = ${JSON.stringify(valeur)}
      const els = [...document.querySelectorAll('button,a,[role=tab],[role=button],li,div,span')]
      const el = els.find((e) => e.textContent.trim() === t) || els.find((e) => e.textContent.trim().startsWith(t))
      if (!el) return false
      el.click(); return true })()`)
    if (!ok) console.error('introuvable :', valeur)
  } else if (quoi === '--js') {
    const v = await evaluer(valeur)
    if (!sortie) console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2))
  } else if (quoi === '--attendre') await pause(Number(valeur))
  await pause(600)
}

if (sortie) {
  const r = await cdp('Page.captureScreenshot', { format: 'png' })
  const { writeFileSync } = await import('node:fs')
  writeFileSync(sortie, Buffer.from(r.result.data, 'base64'))
  console.log(sortie)
}
ws.close()
