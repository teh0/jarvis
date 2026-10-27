#!/usr/bin/env node
// The screens safety net: photographs Jarvis's fixed screens in the test instance and compares them with a reference.
//
//   node scripts/screens/run.mjs record            photographs every screen into the reference
//   node scripts/screens/run.mjs compare           photographs again, lists the changed screens, exits 1 if any
//   node scripts/screens/run.mjs compare --only home,settings
//   node scripts/screens/run.mjs compare --tolerance 0   counts every pixel that moved, even by one level
//
// The test instance must run with its CDP port open (JARVIS_CDP, 9341 by default). Shots land in apps/atelier/.screens/
// (git-ignored): `reference/`, and `last/` with each new shot and its `.diff.png`. Clocks are frozen, animations, transitions and the caret switched off, the text
// typed in a composer made transparent, live readings (song, AI gauge) hidden; Jarvis is left where it was found.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { connect } from './cdp.mjs'
import { decodePng, encodePng } from './png.mjs'
import { diffImages, formatReport } from './pixels.mjs'
import { masks, screens } from './screens.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../.screens')
const REFERENCE = join(ROOT, 'reference')
const LAST = join(ROOT, 'last')
const TARGETS = join(REFERENCE, 'targets.json')
const PORT = process.env.JARVIS_CDP || '9341'
/** The instant every renderer clock shows: far enough ahead that test data is in its past. */
const FROZEN_AT = 'new Date(2027, 5, 1, 12, 0, 0).getTime()'
/** Local keys a screen may change, put back at the end. */
const KEPT_KEYS = ['jarvis.shell.place', 'jarvis.shell.last', 'jarvis.mission.shelf']

const [mode, ...rest] = process.argv.slice(2)
if (mode !== 'record' && mode !== 'compare') {
  console.error('usage: run.mjs record|compare [--only name,name]')
  process.exit(2)
}
const onlyAt = rest.indexOf('--only')
const only = onlyAt >= 0 ? new Set(rest[onlyAt + 1].split(',')) : null
const chosen = screens.filter((s) => !only || only.has(s.name))
/**
 * How far a channel may move before its pixel counts as changed. The GPU rasterises a few edge pixels differently
 * from one shot to the next by up to 4 levels out of 255 (measured on the test instance, 2026-10-27); a colour change
 * meant or not moves far more.
 */
const toleranceAt = rest.indexOf('--tolerance')
const tolerance = toleranceAt >= 0 ? Number(rest[toleranceAt + 1]) : 4

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const page = await connect(PORT)
const js = (fn, ...args) => page.evaluate(`(${fn})(${args.map((a) => JSON.stringify(a)).join(',')})`)

// ── Freezing the page ─────────────────────────────────────────────────────

const FREEZE_CSS = `
*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }
textarea, [contenteditable] { color: transparent !important; }
[data-sonner-toaster] { display: none !important; }
[data-screens-mask] { visibility: hidden !important; }`

async function freeze() {
  await js(
    (css, frozenAt) => {
      const style = document.createElement('style')
      style.id = 'screens-net-freeze'
      style.textContent = css
      document.head.append(style)
      if (window.__screensRealDate) return
      const Real = Date
      const now = new Function(`return ${frozenAt}`)()
      class Frozen extends Real {
        constructor(...args) {
          super(...(args.length ? args : [now]))
        }
        static now() {
          return now
        }
      }
      window.__screensRealDate = Real
      window.Date = Frozen
    },
    FREEZE_CSS,
    FROZEN_AT,
  )
}

async function thaw() {
  await js(() => {
    document.getElementById('screens-net-freeze')?.remove()
    for (const el of document.querySelectorAll('[data-screens-mask]')) el.removeAttribute('data-screens-mask')
    if (window.__screensRealDate) window.Date = window.__screensRealDate
    delete window.__screensRealDate
  })
}

// ── Driving the page ──────────────────────────────────────────────────────

const mouse = async (type, x, y) => page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 })

/** The driver handed to each screen's `open`. */
const driver = {
  async go(place) {
    await js((p) => window.jarvisDemo.go(p), place)
    await pause(500)
  },
  wait: pause,
  async setLocal(key, value) {
    await js((k, v) => localStorage.setItem(k, v), key, value)
  },
  /** A real click at the centre of the element: Radix menus open on the pointer, not on `click()`. */
  async click(selector, { text = null, index = 0 } = {}) {
    let point = null
    for (let tries = 0; tries < 20 && !point; tries++) {
      point = await js(
        (sel, words, i) => {
          const all = [...document.querySelectorAll(sel)].filter((el) => words === null || el.textContent.trim() === words)
          const el = all[i]
          if (!el) return null
          el.scrollIntoView({ block: 'nearest' })
          const r = el.getBoundingClientRect()
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        },
        selector,
        text,
        index,
      )
      if (!point) await pause(150)
    }
    if (!point) throw new Error(`not found: ${selector}${text ? ` « ${text} »` : ''}`)
    await mouse('mouseMoved', point.x, point.y)
    await mouse('mousePressed', point.x, point.y)
    await mouse('mouseReleased', point.x, point.y)
    await pause(400)
  },
  async key(key, { meta = false } = {}) {
    const modifiers = meta ? 4 : 0
    const code = key.length === 1 ? `Key${key.toUpperCase()}` : key
    const keyCode = key.length === 1 ? key.toUpperCase().charCodeAt(0) : key === 'Escape' ? 27 : 0
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers, windowsVirtualKeyCode: keyCode })
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, modifiers, windowsVirtualKeyCode: keyCode })
    await pause(400)
  },
}

/** Back to a bare Accueil: no popup, no menu, no panel. Leaving and coming back remounts a screen with the frozen clock. */
async function reset() {
  for (let i = 0; i < 4; i++) {
    // Escape only inside a popup: in a composer it would stop a busy session.
    const open = await js(() => {
      if (document.activeElement?.matches('textarea,[contenteditable]')) document.activeElement.blur()
      return !!document.querySelector('[role=dialog],[role=menu],[cmdk-root]')
    })
    if (!open) break
    await driver.key('Escape')
  }
  await js(() => window.jarvisDemo.setPanel(null))
  await driver.go({ kind: 'home' })
}

async function applyMasks() {
  await js((list) => {
    for (const { selector, text, up } of list)
      for (let el of document.querySelectorAll(selector)) {
        if (text !== undefined && el.textContent.trim() !== text) continue
        for (let i = 0; i < up && el.parentElement; i++) el = el.parentElement
        el.setAttribute('data-screens-mask', '')
      }
  }, masks)
}

/** Shoots until two shots in a row are identical, so a screen still loading is never compared. */
async function steadyShot() {
  await mouse('mouseMoved', 1, 1)
  let previous = null
  for (let tries = 0; tries < 12; tries++) {
    await js(() => document.fonts.ready.then(() => true))
    await applyMasks()
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' })
    if (data === previous) return { png: Buffer.from(data, 'base64'), steady: true }
    previous = data
    await pause(tries === 0 ? 300 : 600)
  }
  return { png: Buffer.from(previous, 'base64'), steady: false }
}

// ── Targets: which project and discussion, fixed when the reference is recorded ──

async function resolveTargets() {
  const found = await js(async () => {
    const discussions = await window.atelier.discussions()
    const d = discussions.find((x) => x.project && x.session)
    return d ? { project: d.project, discussion: d.session } : null
  })
  if (!found) throw new Error('the test instance has no discussion to photograph')
  return found
}

// ── The run ───────────────────────────────────────────────────────────────

let targets = null
const saved = await js((keys) => Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)])), KEPT_KEYS)
const results = []
try {
  if (mode === 'record') {
    targets = await resolveTargets()
    mkdirSync(REFERENCE, { recursive: true })
    writeFileSync(TARGETS, JSON.stringify(targets, null, 2) + '\n')
  } else {
    if (!existsSync(TARGETS)) throw new Error('no reference yet: run `record` first')
    targets = JSON.parse(readFileSync(TARGETS, 'utf8'))
    mkdirSync(LAST, { recursive: true })
  }
  await freeze()
  for (const screen of chosen) {
    await reset()
    await screen.open(driver, targets)
    const { png, steady } = await steadyShot()
    if (!steady) console.error(`  ${screen.name}: never steady, something on it still moves`)
    if (mode === 'record') {
      writeFileSync(join(REFERENCE, `${screen.name}.png`), png)
      console.log(`  ${screen.name}`)
      continue
    }
    const shot = join(LAST, `${screen.name}.png`)
    writeFileSync(shot, png)
    const referencePath = join(REFERENCE, `${screen.name}.png`)
    if (!existsSync(referencePath)) {
      results.push({ name: screen.name, missing: true })
      continue
    }
    const d = diffImages(decodePng(readFileSync(referencePath)), decodePng(png), { tolerance })
    const diff = join(LAST, `${screen.name}.diff.png`)
    if (d.changed) writeFileSync(diff, encodePng(d.image))
    else rmSync(diff, { force: true })
    results.push({ name: screen.name, changed: d.changed, ignored: d.ignored, sizeChanged: d.sizeChanged, box: d.box, diff })
  }
} finally {
  await reset().catch(() => undefined)
  await thaw().catch(() => undefined)
  await js(
    (values) => {
      for (const [k, v] of Object.entries(values)) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v)
      window.jarvisDemo.go(JSON.parse(values['jarvis.shell.place'] ?? '{"kind":"home"}'))
    },
    saved,
  ).catch(() => undefined)
  page.close()
}

if (mode === 'record') console.log(`${chosen.length} screens recorded in ${REFERENCE}`)
else {
  console.log(formatReport(results))
  if (results.some((r) => r.missing || r.changed > 0)) process.exit(1)
}
