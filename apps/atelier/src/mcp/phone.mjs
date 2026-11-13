/**
 * The `phone_*` tools: a session drives the person's real iPhone (the @copycat workflow walks an App Store app on it),
 * while the person watches it live in Jarvis's tool area. Jarvis starts the driver, WebDriverAgent, on the phone
 * (main/iphone.ts); the tools then talk to it straight over the Wi-Fi (shared/iphone.mjs). What spends money is
 * refused here, in code: the person does it, never a session.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import {
  WDA_SETTING, compactElements, elementAt, formatElements, leaves, lookedUp, paymentSheetIn, paywallIn, spendingWord, storeAppOf, wdaClient,
} from '../shared/iphone.mjs'

const none = { type: 'object', properties: {}, additionalProperties: false }

export const PHONE_TOOLS = [
  {
    name: 'phone_start',
    description:
      "Put the user's real iPhone in Jarvis, live in the tool area beside the conversation, and make it drivable by the other phone_ tools. The first time takes a few minutes (Jarvis builds its driver), then seconds. The iPhone must be unlocked and on the Mac's Wi-Fi.",
    inputSchema: none,
  },
  {
    name: 'phone_open',
    description:
      "Open an app on the iPhone from its App Store link, or its bundle id. If it isn't installed, its store page opens instead: installing is the user's to do (Face ID) — ask them, then call again.",
    inputSchema: {
      type: 'object',
      properties: { app: { type: 'string', description: 'an App Store link (https://apps.apple.com/fr/app/…/id123), or a bundle id (com.apple.weather)' } },
      required: ['app'],
      additionalProperties: false,
    },
  },
  {
    name: 'phone_screen',
    description:
      'What the iPhone shows now: a screenshot at point scale (a pixel of it is a point to tap) and its elements, each with a ref and its centre. Call it after each action before deciding the next.',
    inputSchema: {
      type: 'object',
      properties: { save: { type: 'string', description: 'optional: an absolute .png path where the full-resolution screenshot is kept' } },
      additionalProperties: false,
    },
  },
  {
    name: 'phone_tap',
    description:
      'Tap an element by its ref from the last phone_screen, or a point (x, y). A tap that would buy, subscribe, start a trial or restore purchases is refused: spending is the user\'s to do.',
    inputSchema: {
      type: 'object',
      properties: { ref: { type: 'number' }, x: { type: 'number' }, y: { type: 'number' } },
      additionalProperties: false,
    },
  },
  {
    name: 'phone_swipe',
    description: "Swipe a finger across the screen. `up` moves the content up, to what's below; `left` goes to the next page of a carousel.",
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['up', 'down', 'left', 'right'] },
        x: { type: 'number', description: 'optional: where the finger starts, the middle of the screen by default' },
        y: { type: 'number' },
        distance: { type: 'number', description: 'optional, in points: half the screen by default' },
      },
      required: ['direction'],
      additionalProperties: false,
    },
  },
  {
    name: 'phone_type',
    description: 'Type text into the field that has the focus (tap it first). Never a password or a card number: ask the user to type those.',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string' }, submit: { type: 'boolean', description: 'press return after it' } },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'phone_alert',
    description:
      "Answer the system popup on screen (a permission, notifications, tracking). Without a choice it declines: the app goes on without being granted anything, and the user's phone stays as it was.",
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['dismiss', 'accept'] },
        button: { type: 'string', description: 'optional: the exact button to press, as phone_screen lists it' },
      },
      additionalProperties: false,
    },
  },
  { name: 'phone_home', description: "Go to the iPhone's home screen.", inputSchema: none },
  { name: 'phone_stop', description: 'Stop driving the iPhone once done: Jarvis takes its driver off the phone.', inputSchema: none },
]

export const PHONE_TOOL_NAMES = PHONE_TOOLS.map((t) => t.name)

const text = (s, isError = false) => ({ content: [{ type: 'text', text: s }], isError })

const WHY_NOT_STARTED = {
  'no-phone': 'No iPhone is known to this Mac: the user plugs it in once with a cable and trusts the Mac.',
  'not-paired': "The iPhone isn't paired with this Mac: the user plugs it in once with a cable and trusts the Mac.",
  unreachable: "The iPhone can't be reached: it must be on, unlocked and on the same Wi-Fi as the Mac.",
  'developer-mode': "The iPhone's developer mode is off: Settings › Privacy & Security › Developer Mode, then it restarts.",
  'no-profile': 'No provisioning profile on this Mac can sign the driver for this iPhone: the user opens Xcode with their Apple account once.',
  locked: 'The iPhone is locked: ask the user to unlock it, then call phone_start again.',
  untrusted: "The iPhone doesn't trust the driver's developer yet: the user opens Settings › General › VPN & Device Management, trusts it, then you call phone_start again.",
  timeout: "The driver didn't start within three minutes: ask the user to unlock the iPhone and keep it awake, then call phone_start again.",
}

/** The phone tools of one session: `request` asks Jarvis's main process and waits for its answer. */
export function phoneTools({ setting, request }) {
  let last = { list: [], bundleId: '' }
  let size = null
  const wda = () => {
    try {
      const w = JSON.parse(setting(WDA_SETTING) || 'null')
      return w?.url ? wdaClient(w.url) : null
    } catch {
      return null
    }
  }
  const pointsOf = async (w) => (size ??= (await w.screen()).screenSize)

  /** The screen as rules read it: its elements, the app in front, whether Apple's payment sheet is up. */
  const read = async (w) => {
    const [tree, app, alert] = await Promise.all([w.source(), w.activeApp().catch(() => ({})), w.alertText()])
    const list = compactElements(tree, await pointsOf(w))
    const bundleId = app.bundleId ?? ''
    const texts = [...list.map((e) => e.label), alert]
    last = { list, bundleId }
    return { list, bundleId, alert, sheet: paymentSheetIn(texts, bundleId), paywall: paywallIn(texts) }
  }
  const SHEET = "Apple's payment sheet is on screen. Stop here and touch nothing: tell the user, who closes it themselves."

  const handlers = {
    async phone_start() {
      const answer = await request('phone')
      if (!answer) return text("Jarvis didn't answer within ten minutes: is it running?", true)
      if (!answer.ok) return text(WHY_NOT_STARTED[answer.reason] ?? `The iPhone didn't start: ${answer.reason}`, true)
      size = null
      const p = answer.phone ?? {}
      return text(`The iPhone (${p.model || 'iPhone'}, iOS ${p.os || '?'}) is on screen in Jarvis's tool area, and yours to drive: phone_open, then phone_screen.`)
    },

    async phone_open(w, a) {
      const raw = String(a.app ?? '').trim()
      let bundleId = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(raw) && !/apple\.com/.test(raw) ? raw : ''
      let name = bundleId
      const store = bundleId ? null : storeAppOf(raw)
      if (!bundleId) {
        if (!store) return text('Pass an App Store link (…/id123456789) or a bundle id.', true)
        const r = await fetch(`https://itunes.apple.com/lookup?id=${store.id}&country=${store.country}`, { signal: AbortSignal.timeout(15000) })
        const found = lookedUp(await r.json().catch(() => null))
        if (!found) return text(`The App Store knows no app ${store.id} in ${store.country}.`, true)
        ;({ bundleId, name } = found)
      }
      // 0: the phone doesn't know it — not installed.
      if ((await w.appState(bundleId)) === 0) {
        if (!store) return text(`${bundleId} isn't installed on the iPhone.`, true)
        await w.openUrl(`itms-apps://apps.apple.com/app/id${store.id}`)
        return text(`${name} isn't installed: its App Store page is open on the iPhone. Ask the user to install it (Get, then Face ID — never you), then call phone_open again.`)
      }
      await w.launch(bundleId)
      return text(`${name} (${bundleId}) is open. phone_screen shows it.`)
    },

    async phone_screen(w, a) {
      const save = String(a.save ?? '').trim()
      if (save && (!isAbsolute(save) || !save.endsWith('.png'))) return text('`save` is an absolute path ending in .png.', true)
      const [png, s] = await Promise.all([w.screenshot(), read(w)])
      if (save) {
        mkdirSync(dirname(save), { recursive: true })
        writeFileSync(save, png)
      }
      const head = [
        `App in front: ${s.bundleId || 'unknown'}.`,
        s.sheet ? SHEET : '',
        s.alert ? `A system popup is up: « ${s.alert.replace(/\s+/g, ' ').slice(0, 200)} »${await w.alertButtons().then((b) => (b.length ? ` — buttons: ${b.map((x) => `« ${x} »`).join(', ')}` : '')).catch(() => '')}. phone_alert answers it.` : '',
        s.paywall ? 'This screen is a paywall: only what leaves it (close, not now, skip) can be tapped.' : '',
        save ? `Full-resolution screenshot kept at ${save}.` : '',
      ].filter(Boolean)
      return { content: [{ type: 'image', data: smaller(png, await pointsOf(w)), mimeType: 'image/jpeg' }, { type: 'text', text: `${head.join('\n')}\n\n${formatElements(s.list) || '(no element listed)'}` }], isError: false }
    },

    async phone_tap(w, a) {
      let target = null
      let s = null
      if (a.ref != null) {
        target = last.list.find((e) => e.ref === Number(a.ref)) ?? null
        if (!target) return text(`No element ${a.ref} in the last phone_screen: call it again.`, true)
        const app = await w.activeApp().catch(() => ({}))
        if (paymentSheetIn([], app.bundleId ?? '')) return text(SHEET, true)
        s = { ...last, paywall: paywallIn(last.list.map((e) => e.label)) }
      } else if (Number.isFinite(a.x) && Number.isFinite(a.y)) {
        s = await read(w)
        if (s.sheet) return text(SHEET, true)
        target = elementAt(s.list, a.x, a.y) ?? { label: '', x: Math.round(a.x), y: Math.round(a.y) }
      } else return text('Pass `ref`, or `x` and `y`.', true)
      const word = spendingWord(target.label, s.bundleId)
      if (word) return text(`Refused: « ${target.label} » spends money (${word}). Never you: ask the user whether they do it themselves.`, true)
      if (s.paywall && !leaves(target.label))
        return text(`Refused: this screen is a paywall, and « ${target.label || `${target.x}, ${target.y}`} » doesn't leave it. Tap what closes it (close, not now, skip), or ask the user.`, true)
      await w.tap(target.x, target.y)
      await new Promise((r) => setTimeout(r, 700))
      const after = await read(w).catch(() => null)
      if (after?.sheet) return text(`Tapped, and ${SHEET}`, true)
      return text(`Tapped « ${target.label || `${target.x}, ${target.y}`} ».`)
    },

    async phone_swipe(w, a) {
      const { width, height } = await pointsOf(w)
      const from = { x: Number.isFinite(a.x) ? a.x : Math.round(width / 2), y: Number.isFinite(a.y) ? a.y : Math.round(height / 2) }
      const d = Number.isFinite(a.distance) ? a.distance : Math.round((a.direction === 'left' || a.direction === 'right' ? width : height) / 2)
      const to = {
        up: { x: from.x, y: from.y - d },
        down: { x: from.x, y: from.y + d },
        left: { x: from.x - d, y: from.y },
        right: { x: from.x + d, y: from.y },
      }[a.direction]
      if (!to) return text('`direction`: up, down, left or right.', true)
      const clamp = (p) => ({ x: Math.max(1, Math.min(width - 1, Math.round(p.x))), y: Math.max(1, Math.min(height - 1, Math.round(p.y))) })
      await w.swipe(clamp(from), clamp(to))
      return text(`Swiped ${a.direction}.`)
    },

    async phone_type(w, a) {
      const value = String(a.text ?? '')
      if (!value) return text('Nothing to type.', true)
      await w.type(a.submit ? `${value}\n` : value)
      return text(`Typed ${value.length} character(s)${a.submit ? ', then return' : ''}.`)
    },

    async phone_alert(w, a) {
      const alert = await w.alertText()
      if (!alert) return text('No system popup on screen.', true)
      const button = String(a.button ?? '').trim()
      const word = spendingWord(button || alert)
      if (word && (button || a.action === 'accept')) return text(`Refused: this popup spends money (${word}). Ask the user.`, true)
      await w.alert(a.action === 'accept' ? 'accept' : 'dismiss', button || undefined)
      return text(`Popup « ${alert.replace(/\s+/g, ' ').slice(0, 120)} » ${button ? `answered « ${button} »` : a.action === 'accept' ? 'accepted' : 'declined'}.`)
    },

    async phone_home(w) {
      await w.home()
      return text('On the home screen.')
    },

    async phone_stop() {
      await request('phone-stop')
      last = { list: [], bundleId: '' }
      return text('The iPhone is free again: its driver is off.')
    },
  }

  return async (name, a) => {
    const handler = handlers[name]
    if (name === 'phone_start' || name === 'phone_stop') return handler(null, a)
    const w = wda()
    if (!w || !(await w.ready())) return text("The iPhone isn't started: call phone_start first.", true)
    try {
      return await handler(w, a)
    } catch (e) {
      return text(`The iPhone didn't do it: ${e.message}`, true)
    }
  }
}

/** The screenshot at point scale, as a JPEG: light for the conversation, a pixel per point to tap. */
function smaller(png, size) {
  const dir = mkdtempSync(join(tmpdir(), 'jarvis-phone-'))
  try {
    writeFileSync(join(dir, 'in.png'), png)
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '70', '-z', String(Math.round(size.height)), String(Math.round(size.width)), join(dir, 'in.png'), '--out', join(dir, 'out.jpg')], { stdio: 'ignore' })
    return readFileSync(join(dir, 'out.jpg')).toString('base64')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

