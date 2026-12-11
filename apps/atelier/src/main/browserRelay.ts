import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { WebSocket, WebSocketServer } from 'ws'

/**
 * JARVIS'S BROWSER, DRIVEN BY A SESSION, IN FRONT OF THE PERSON.
 *
 * A demo agent drove a hidden Chromium of its own (Playwright scripts): the browser beside the conversation stayed on
 * its first page while the work happened out of sight (Theo, 2026-11-05: « on ne le voit pas travailler »). Now each
 * session gets Playwright MCP, plugged here (draft.mcpConfig) instead of launching a browser.
 *
 * This is a relay in front of Jarvis's own debugging port. Through it, the browser holds only the pages of Jarvis's
 * browser panel — `<webview>`s, which Playwright ignores, shown to it as ordinary tabs — and never Jarvis's own windows
 * nor the device's screen: a session clicks in the page, never in the person's interface. Asked for a new tab, it opens
 * the panel on the session's project; asked to close it, it leaves it to the person.
 *
 * Each session has its own address, `/s/<token>/`, the token naming its project and session.
 */
export type RelayDeps = {
  /** Jarvis's debugging port, `http://127.0.0.1:<port>`: null while it isn't known yet */
  upstream: () => string | null
  /** the target ids of the browser panel's pages this session may drive, as they are now: its own conversation's */
  pages: (who: Who) => Promise<Set<string>>
  /** put the browser panel in front of the person, on this address, for this session's project */
  open: (url: string, who: Who) => void
  /** a session types in this page: its keys must reach it, not what the person has focused in Jarvis */
  typing?: (targetId: string) => Promise<void>
  /** a key or a text for a page kept behind another conversation, given to the page itself: true when it was */
  keyInto?: (targetId: string, method: string, params: Record<string, unknown>) => Promise<boolean>
  log?: (line: string) => void
}

export type Who = { project: string; session: string }

export const tokenOf = (who: Who): string => Buffer.from(JSON.stringify(who)).toString('base64url')

const whoOf = (token: string): Who | null => {
  try {
    const d = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'))
    return typeof d?.project === 'string' && typeof d?.session === 'string' ? d : null
  } catch {
    return null
  }
}

/** Ids for what the relay asks itself, out of the client's way. */
let ownId = 1_000_000_000

type Message = { id?: number; method?: string; sessionId?: string; params?: Record<string, unknown>; result?: Record<string, unknown>; error?: unknown }
type TargetInfo = { targetId: string; type: string; url?: string }

/** Starts the relay on a free port of 127.0.0.1; resolves its port. */
export function startBrowserRelay(deps: RelayDeps): Promise<{ port: number; close: () => void }> {
  const server = http.createServer((req, res) => void answerHttp(deps, req, res, port()))
  const port = (): number => (server.address() as AddressInfo).port
  new WebSocketServer({ server }).on('connection', (down, req) => relaySocket(deps, down, req.url ?? ''))
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve({ port: port(), close: () => server.close() })),
  )
}

/** `/s/<token>/rest` → the session and what is asked upstream. */
const split = (url: string): { who: Who; token: string; rest: string } | null => {
  const m = /^\/s\/([\w-]+)(\/.*)?$/.exec(url)
  const who = m ? whoOf(m[1]) : null
  return m && who ? { who, token: m[1], rest: m[2] ?? '/' } : null
}

async function answerHttp(deps: RelayDeps, req: http.IncomingMessage, res: http.ServerResponse, port: number): Promise<void> {
  const at = split(req.url ?? '')
  const up = deps.upstream()
  if (!at || !up) {
    res.writeHead(at ? 503 : 404).end()
    return
  }
  try {
    const r = await fetch(up + at.rest)
    let body = await r.text()
    const base = `127.0.0.1:${port}/s/${at.token}`
    if (/^\/json(\/list)?\/?$/.test(at.rest)) {
      const pages = await deps.pages(at.who)
      body = JSON.stringify((JSON.parse(body) as TargetInfo[]).filter((t) => pages.has(t.targetId ?? (t as { id?: string }).id ?? '')).map(asTab))
    }
    res.writeHead(r.status, { 'content-type': 'application/json' })
    res.end(body.replace(/(ws:\/\/|devtools:\/\/[^"]*?ws=)(127\.0\.0\.1|localhost):\d+/g, `$1${base}`))
  } catch {
    res.writeHead(502).end()
  }
}

/** A panel page, as an ordinary tab: Playwright attaches to pages only. */
const asTab = <T extends { type: string }>(t: T): T => (t.type === 'webview' ? { ...t, type: 'page' } : t)

function relaySocket(deps: RelayDeps, down: WebSocket, url: string): void {
  const at = split(url)
  const upUrl = deps.upstream()
  if (!at || !upUrl) {
    down.close()
    return
  }
  const up = new WebSocket(upUrl.replace(/^http/, 'ws') + at.rest)
  const early: string[] = []
  const toUp = (m: Message): void => {
    const s = JSON.stringify(m)
    if (up.readyState === WebSocket.OPEN) up.send(s)
    else early.push(s)
  }
  const toDown = (m: Message): void => {
    if (down.readyState === WebSocket.OPEN) down.send(JSON.stringify(m))
  }
  // Targets and sessions kept from the client: Jarvis's windows, the device, and what runs inside them.
  const hidden = new Set<string>()
  // The panel's pages the client was told it's attached to: a new tab is answered once it has been.
  const shown = new Set<string>()
  // Which page each of the client's sessions drives: where its keys go.
  const pageOf = new Map<string, string>()
  // What the relay asked upstream itself: its answers stay here.
  const mine = new Map<number, (m: Message) => void>()
  const ask = (method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<Message> =>
    new Promise((resolve) => {
      const id = (ownId += 1)
      mine.set(id, resolve)
      toUp({ id, method, params, ...(sessionId ? { sessionId } : {}) })
    })

  /**
   * A text written where the page has its focus — down into a same-origin frame — as typing would: the page's own
   * editing, its `input` events, its undo. False when nothing there takes it (no field focused, a field of another origin).
   */
  const writtenInPage = async (text: string, sessionId: string): Promise<boolean> => {
    const expression = `(() => { let d = document; while (d.activeElement?.contentDocument) d = d.activeElement.contentDocument; return d.execCommand('insertText', false, ${JSON.stringify(text)}) })()`
    const r = await ask('Runtime.evaluate', { expression, returnByValue: true }, sessionId)
    return (r.result?.result as { value?: unknown } | undefined)?.value === true
  }

  /** Is this target one of the panel's pages? Read again when unknown: a page just opened isn't known yet. */
  let known = new Set<string>()
  const isPage = async (t: TargetInfo): Promise<boolean> => {
    if (t.type !== 'webview') return false
    if (!known.has(t.targetId)) known = await deps.pages(at.who)
    return known.has(t.targetId)
  }

  // Upstream messages, in their order: a page's check may wait on the panel's list.
  let line = Promise.resolve()
  up.on('message', (raw) => {
    const m = JSON.parse(raw.toString()) as Message
    line = line.then(() => fromUp(m)).catch((e) => deps.log?.(`[browser] ${e instanceof Error ? e.message : String(e)}`))
  })
  const fromUp = async (m: Message): Promise<void> => {
    if (m.id !== undefined && mine.has(m.id)) {
      mine.get(m.id)?.(m)
      mine.delete(m.id)
      return
    }
    if (m.sessionId && hidden.has(m.sessionId)) return
    const p = m.params as { targetInfo?: TargetInfo; sessionId?: string; targetId?: string; waitingForDebugger?: boolean } | undefined
    if (p?.targetInfo && ['page', 'webview'].includes(p.targetInfo.type)) {
      if (!(await isPage(p.targetInfo))) {
        hidden.add(p.targetInfo.targetId)
        if (p.sessionId) {
          hidden.add(p.sessionId)
          // Attached for the client, maybe paused until it says go: it goes on, and is let go.
          if (p.waitingForDebugger) void ask('Runtime.runIfWaitingForDebugger', {}, p.sessionId)
          void ask('Target.detachFromTarget', { sessionId: p.sessionId })
        }
        return
      }
      p.targetInfo = asTab(p.targetInfo)
      if (m.method === 'Target.attachedToTarget') {
        shown.add(p.targetInfo.targetId)
        if (p.sessionId) pageOf.set(p.sessionId, p.targetInfo.targetId)
      }
    }
    if (m.method === 'Target.targetDestroyed' && p?.targetId && hidden.has(p.targetId)) return
    if (m.method === 'Target.detachedFromTarget' && p?.sessionId && hidden.has(p.sessionId)) return
    const r = m.result as { targetInfos?: TargetInfo[]; targetInfo?: TargetInfo } | undefined
    if (r?.targetInfos) {
      known = await deps.pages(at.who)
      r.targetInfos = r.targetInfos.filter((t) => !['page', 'webview'].includes(t.type) || known.has(t.targetId)).map(asTab)
    }
    if (r?.targetInfo) r.targetInfo = asTab(r.targetInfo)
    toDown(m)
  }

  // The input commands keep their order: a key waiting for its page's focus is never overtaken by the next click.
  let inputs = Promise.resolve()
  down.on('message', (raw) => {
    const m = JSON.parse(raw.toString()) as Message
    const fail = (e: unknown): void => toDown({ id: m.id, error: { code: -32000, message: e instanceof Error ? e.message : String(e) } })
    if (m.method?.startsWith('Input.')) inputs = inputs.then(() => fromDown(m)).catch(fail)
    else void fromDown(m).catch(fail)
  })
  const fromDown = async (m: Message): Promise<void> => {
    switch (m.method) {
      case 'Target.createTarget': {
        // A new tab: the panel's page, opened in front of the person if it isn't.
        const url = String(m.params?.url ?? '')
        let pages = await deps.pages(at.who)
        if (pages.size === 0) {
          deps.open(url && url !== 'about:blank' ? url : '', at.who)
          for (let i = 0; i < 40 && pages.size === 0; i += 1) {
            await new Promise((r) => setTimeout(r, 250))
            pages = await deps.pages(at.who)
          }
        }
        const [targetId] = pages
        if (!targetId) throw new Error("Jarvis's browser didn't open: is Jarvis's window open?")
        known = pages
        // Playwright looks for the page it was told of: the answer waits for it (a few seconds at most). Chrome never
        // tells of a webview opened after the client came: the relay attaches to it, which tells of it.
        if (!shown.has(targetId)) await ask('Target.attachToTarget', { targetId, flatten: true })
        for (let i = 0; i < 40 && !shown.has(targetId); i += 1) await new Promise((r) => setTimeout(r, 125))
        await line
        toDown({ id: m.id, sessionId: m.sessionId, result: { targetId } })
        return
      }
      case 'Target.closeTarget':
        // The page stays for the person: they close it.
        toDown({ id: m.id, sessionId: m.sessionId, result: { success: true } })
        return
      case 'Browser.close':
        toDown({ id: m.id, sessionId: m.sessionId, result: {} })
        return
      // Bringing the page to the front raises all of Jarvis over whatever the person is working in (Theo, 2026-11-06:
      // « il remet Jarvis au premier plan, c'est gênant »): the page is already in its panel, in sight — answered, not sent.
      case 'Page.bringToFront':
      case 'Target.activateTarget':
      // Nor does it size the page: a set size draws it at that size whatever the panel's, the rest of the panel left black
      // (Theo, 2026-11-06: « une grosse barre en bas qui cache un tiers de l'écran du navigateur »); the panel's size it is.
      case 'Emulation.setDeviceMetricsOverride':
        toDown({ id: m.id, sessionId: m.sessionId, result: {} })
        return
      // Keys go to whatever has the focus in Jarvis's window — a page of the panel is a webview, not focused by a click
      // sent to it: an email and a password typed by a session landed in the person's message field (Theo, 2026-11-11,
      // and again 2026-12-11: « Jarvis continue d'écrire dans l'input du chat »). A text is written into the page itself,
      // where its own focus is, leaving the person's caret alone; a key, or a text the page won't take that way, waits
      // for the page to take the focus.
      case 'Input.insertText': {
        if (m.sessionId && (await writtenInPage(String(m.params?.text ?? ''), m.sessionId))) {
          toDown({ id: m.id, sessionId: m.sessionId, result: {} })
          return
        }
      }
      // falls through
      case 'Input.dispatchKeyEvent':
      case 'Input.imeSetComposition': {
        const page = m.sessionId ? pageOf.get(m.sessionId) : undefined
        // Behind another conversation, the page can't take the focus: the person types in the one on screen.
        if (page && deps.keyInto && (await deps.keyInto(page, m.method, m.params ?? {}).catch(() => false))) {
          toDown({ id: m.id, sessionId: m.sessionId, result: {} })
          return
        }
        if (page && deps.typing) await deps.typing(page).catch(() => undefined)
        toUp(m)
        return
      }
      default:
        toUp(m)
    }
  }

  up.on('open', () => early.splice(0).forEach((s) => up.send(s)))
  const end = (): void => {
    up.close()
    down.close()
  }
  up.on('close', end)
  up.on('error', end)
  down.on('close', end)
  down.on('error', end)
}
