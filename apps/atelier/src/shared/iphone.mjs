/**
 * The person's real iPhone, driven through WebDriverAgent (WDA), a test runner Jarvis builds and starts on it
 * (main/iphone.ts). Plain JavaScript: the sessions' MCP server (mcp/phone.mjs) and the main process (the panel's
 * take-over) both use it. What's here: the thin WDA client, and the rules that read a screen — its elements in a
 * compact list, the words that spend money, Apple's payment sheet.
 */

/** Where Jarvis keeps the running WDA's addresses, in the base's settings: `{ url, stream, udid }`. */
export const WDA_SETTING = 'iphone_wda'

/** Element types worth listing: what a person reads or touches. */
const LISTED = new Set([
  'Button', 'Link', 'Cell', 'TextField', 'SecureTextField', 'SearchField', 'TextView', 'Switch', 'Toggle', 'Slider',
  'StaticText', 'Image', 'Icon', 'Tab', 'SegmentedControl', 'PageIndicator', 'Picker', 'PickerWheel', 'Stepper', 'Alert',
])

const MAX_ELEMENTS = 160

/**
 * The elements on screen, flattened from WDA's source (`/source?format=json`): the visible ones that say something,
 * each with its centre in points (what a tap takes), the screen's `size` in points dropping what lies outside it.
 * A label repeated by its child at the same place counts once.
 */
export function compactElements(tree, size) {
  const out = []
  const seen = new Set()
  const walk = (n) => {
    if (!n || out.length >= MAX_ELEMENTS) return
    const type = String(n.type ?? '').replace(/^XCUIElementType/, '')
    const r = n.rect ?? {}
    const text = String(n.label || n.name || n.value || '').replace(/\s+/g, ' ').trim()
    const visible = n.isVisible === undefined || n.isVisible === '1' || n.isVisible === true
    const inside = r.width > 0 && r.height > 0 && r.x + r.width > 0 && r.y + r.height > 0 && (!size || (r.x < size.width && r.y < size.height))
    if (LISTED.has(type) && text && visible && inside) {
      const x = Math.round(Math.max(0, r.x) + Math.min(r.width, size ? size.width - Math.max(0, r.x) : r.width) / 2)
      const y = Math.round(Math.max(0, r.y) + Math.min(r.height, size ? size.height - Math.max(0, r.y) : r.height) / 2)
      const key = `${text}|${x}|${y}`
      if (!seen.has(key)) {
        seen.add(key)
        const value = n.value != null && String(n.value) !== text ? String(n.value).slice(0, 80) : ''
        out.push({ ref: out.length + 1, type, label: text.slice(0, 120), value, x, y, rect: { x: r.x, y: r.y, width: r.width, height: r.height } })
      }
    }
    for (const c of n.children ?? []) walk(c)
  }
  walk(tree?.value ?? tree)
  return out
}

/** The list as a session reads it: one line per element, `[ref] Type "label" (x, y)`. */
export function formatElements(list) {
  return list.map((e) => `[${e.ref}] ${e.type} "${e.label}"${e.value ? ` = "${e.value}"` : ''} (${e.x}, ${e.y})`).join('\n')
}

/** The smallest listed element under a point: what a tap there touches. */
export function elementAt(list, x, y) {
  let best = null
  for (const e of list) {
    const r = e.rect
    if (x < r.x || y < r.y || x > r.x + r.width || y > r.y + r.height) continue
    if (!best || r.width * r.height < best.rect.width * best.rect.height) best = e
  }
  return best
}

/* Words that spend money or start a subscription, in French and English. Never a tap of a session: the person does it. */
const SPENDING =
  /\b(?:acheter|achat|s['’]abonner|abonnez-vous|abonnements?|essai gratuit|commencer l['’]essai|essayer gratuitement|restaurer|payer|buy|purchase|subscribe|subscription|start (?:my |your )?(?:free )?trial|free trial|try (?:it )?free|restore|pay)\b/i
/* In the App Store, installing or buying an app is a button too. */
const STORE = /^(?:obtenir|installer|télécharger|get|install|download|re-?download)$|\d+[,.]\d{2}\s*(?:€|\$|£)|(?:€|\$|£)\s*\d/i
export const APP_STORE = 'com.apple.AppStore'

/** The word that makes a tap spend money, if the label has one; '' when it's harmless. */
export function spendingWord(label, bundleId = '') {
  const text = String(label ?? '').trim()
  const m = SPENDING.exec(text) ?? (bundleId === APP_STORE ? STORE.exec(text) : null)
  return m ? m[0] : ''
}

/* A paywall: a price beside words of a trial or a subscription. */
const PRICE = /\d+[,.]\d{2}\s*(?:€|\$|£)|(?:€|\$|£)\s*\d/
/* What leaves a paywall without paying. */
const LEAVES = /^(?:fermer|close|xmark|x|×|✕|dismiss|annuler|cancel|retour|back|plus tard|pas maintenant|not now|later|maybe later|non merci|no thanks|passer|skip|ignorer)$/i

/** Whether the screen is a paywall: a price, and a word of a trial or a subscription. */
export function paywallIn(texts) {
  const all = texts.map((t) => String(t ?? ''))
  return all.some((t) => PRICE.test(t)) && all.some((t) => SPENDING.test(t))
}

/** Whether a label leaves a screen without paying: close, not now, skip… */
export function leaves(label) {
  return LEAVES.test(String(label ?? '').trim())
}

/* Apple's own payment sheet: confirm with the side button, double-click to pay or install, Face ID to buy. */
const PAYMENT_SHEET = /double[- ]?cli(?:ck|quez|quer)|bouton latéral|side button|confirm(?:er)? (?:with|avec) (?:face id|le bouton)|apple pay/i

/* The system processes that draw it, when it takes the foreground. */
const PAYMENT_APPS = new Set(['com.apple.ios.StoreKitUIService', 'com.apple.PassbookUIService', 'com.apple.AuthKitUIService'])

/** Whether Apple's payment sheet is up, from the texts on screen or the app in front. */
export function paymentSheetIn(texts, bundleId = '') {
  return PAYMENT_APPS.has(bundleId) || texts.some((t) => PAYMENT_SHEET.test(String(t ?? '')))
}

/** An App Store app from what a session passes: a store link (`…/fr/app/x/id123`), `id123` or a bare number. */
export function storeAppOf(link) {
  const s = String(link ?? '').trim()
  const id = /(?:^|\/|\bid)(\d{6,})(?:\D|$)/.exec(s)?.[1] ?? ''
  const country = /apps\.apple\.com\/([a-z]{2})\//i.exec(s)?.[1]?.toLowerCase() ?? 'fr'
  return id ? { id, country } : null
}

/** The bundle id and name an iTunes lookup answers for an app; null when it found none. */
export function lookedUp(json) {
  const r = json?.results?.find((x) => x?.bundleId)
  return r ? { bundleId: String(r.bundleId), name: String(r.trackName ?? r.bundleId) } : null
}

/* What WDA's source leaves out: attributes it fetches from the app one element at a time (a round trip each, many on a
   web view). `visible` stays: the list keeps what's shown, not what lies behind a popup. */
const SOURCE_SKIPS = 'accessible,nativeAccessibilityElement,focused,enabled,traits,nativeFrame,frame,placeholderValue,minValue,maxValue'

/**
 * Why a call to WDA failed, as an Error with a `kind`: `timeout` (no whole answer in time), `unreachable` (nothing
 * listens, or the line dropped), `unreadable` (an answer that isn't WDA's JSON, or a picture that isn't one), `wda`
 * (WDA said no, with its words).
 */
export function wdaError(kind, message, extra = {}) {
  return Object.assign(new Error(message), { kind, ...extra })
}

/** A fetch that failed, named: the timeout, or the network's own code (`fetch failed` alone says nothing). */
function failure(e, path, ms, reading) {
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError')
    return wdaError('timeout', `${path}: ${reading ? 'its answer stopped coming' : 'no answer'} within ${Math.round(ms / 1000)} s`)
  // fetch says a network failure with a TypeError (« fetch failed », « terminated »); anything else is no network's.
  if (!(e instanceof TypeError)) return e
  const why = [e?.cause?.code, e?.cause?.message, e?.code, e?.message].filter(Boolean).join(' ')
  return wdaError('unreachable', `${path}: the driver can't be reached (${why.slice(0, 160) || 'no connection'})`)
}

/** A picture's bytes, checked: a PNG or a JPEG, whole enough to be one. */
export function pictureOf(value) {
  if (typeof value !== 'string' || !value) throw wdaError('unreadable', '/screenshot came back without a picture')
  const b = Buffer.from(value, 'base64')
  const png = b.length > 64 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47
  const jpeg = b.length > 64 && b[0] === 0xff && b[1] === 0xd8
  if (!png && !jpeg) throw wdaError('unreadable', `/screenshot came back with ${b.length} bytes that aren't a picture`)
  return b
}

/* One call at a time per WDA, in this process: WDA answers on its main thread, one request after the other, so calls sent
   together only wait there — and a call given up on here still runs there, ahead of the next. */
const lines = new Map()
function inTurn(url, job) {
  const next = (lines.get(url) ?? Promise.resolve()).then(job)
  lines.set(url, next.catch(() => undefined))
  return next
}

/**
 * A thin client of WDA's HTTP API at `url` (`http://192.168.1.20:8100`). WDA keeps one session at a time: the client
 * takes the one running (the panel's or another session's) before making its own. Every answer is checked: a call
 * either gives what it promises or throws a `wdaError`.
 */
export function wdaClient(url, timeout = 15000) {
  const call = (method, path, body, ms = timeout) =>
    inTurn(url, async () => {
      let r
      try {
        r = await fetch(`${url}${path}`, {
          method,
          headers: body ? { 'Content-Type': 'application/json' } : undefined,
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(Math.round(ms)),
        })
      } catch (e) {
        throw failure(e, path.split('?')[0], ms, false)
      }
      let raw
      try {
        raw = await r.text()
      } catch (e) {
        throw failure(e, path.split('?')[0], ms, true)
      }
      let json = null
      try {
        json = raw ? JSON.parse(raw) : null
      } catch {
        /* not JSON: said below */
      }
      if (!r.ok || json?.value?.error) {
        const message = String(json?.value?.message ?? json?.value?.error ?? `HTTP ${r.status}`).split('\n')[0].slice(0, 300)
        throw wdaError('wda', `${path.split('?')[0]}: ${message}`, { status: r.status, code: json?.value?.error ?? '' })
      }
      if (!json || typeof json !== 'object') throw wdaError('unreadable', `${path.split('?')[0]}: an answer that isn't the driver's (${raw.length} bytes)`)
      return json
    })
  let sid = ''
  const session = async () => {
    if (sid) return sid
    const st = await call('GET', '/status')
    sid = st.sessionId ?? st.value?.sessionId ?? ''
    if (!sid) sid = (await call('POST', '/session', { capabilities: { alwaysMatch: {} } })).sessionId
    return sid
  }
  /* A session another client replaced is gone: take the current one again, once. */
  const inSession = async (method, path, body) => {
    try {
      return await call(method, `/session/${await session()}${path}`, body)
    } catch (e) {
      if (e.kind !== 'wda' || (e.status !== 404 && !/session/i.test(String(e.code)))) throw e
      sid = ''
      return call(method, `/session/${await session()}${path}`, body)
    }
  }
  /* WDA's « no » (no alert, say) is an empty answer; a driver gone is still an error. */
  const orNone = (none) => (e) => {
    if (e?.kind === 'wda') return none
    throw e
  }
  const pointer = (moves) => inSession('POST', '/actions', { actions: [{ type: 'pointer', id: 'finger1', parameters: { pointerType: 'touch' }, actions: moves }] })
  return {
    ready: async (ms = timeout) => (await call('GET', '/status', undefined, ms).catch(() => null))?.value?.ready === true,
    screen: async () => (await call('GET', '/wda/screen')).value,
    // WDA gives itself 20 s to take one, then encodes and sends a PNG of a few MB: 30 s by default.
    screenshot: async () => pictureOf((await call('GET', '/screenshot', undefined, timeout * 2)).value),
    source: async () => {
      const tree = (await call('GET', `/source?format=json&excluded_attributes=${SOURCE_SKIPS}`, undefined, (timeout * 5) / 3)).value
      if (!tree || typeof tree !== 'object') throw wdaError('unreadable', '/source came back without a tree')
      return tree
    },
    activeApp: async () => (await call('GET', '/wda/activeAppInfo').catch(orNone(null)))?.value ?? {},
    alertText: async () => (await call('GET', '/alert/text').catch(orNone(null)))?.value ?? '',
    alertButtons: async () => (await inSession('GET', '/wda/alert/buttons').catch(orNone(null)))?.value ?? [],
    alert: (action, name) => call('POST', `/alert/${action}`, name ? { name } : {}),
    tap: (x, y) => pointer([{ type: 'pointerMove', duration: 0, x, y }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 80 }, { type: 'pointerUp', button: 0 }]),
    swipe: (from, to, ms = 400) =>
      pointer([{ type: 'pointerMove', duration: 0, x: from.x, y: from.y }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 60 }, { type: 'pointerMove', duration: ms, x: to.x, y: to.y }, { type: 'pointerUp', button: 0 }]),
    type: (text) => inSession('POST', '/wda/keys', { value: [...text] }),
    home: () => call('POST', '/wda/homescreen'),
    appState: async (bundleId) => (await inSession('POST', '/wda/apps/state', { bundleId })).value,
    launch: (bundleId) => inSession('POST', '/wda/apps/launch', { bundleId }),
    openUrl: (u) => inSession('POST', '/url', { url: u }),
    settings: (s) => inSession('POST', '/appium/settings', { settings: s }),
  }
}
