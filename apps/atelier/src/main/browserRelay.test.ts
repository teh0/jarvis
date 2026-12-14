import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { WebSocket, WebSocketServer } from 'ws'
import { startBrowserRelay, tokenOf, type Who } from './browserRelay.js'

/** A fake Jarvis debugging port: Jarvis's window, the device's screen, the browser panel's page. */
const TARGETS = [
  { targetId: 'win', type: 'page', url: 'http://localhost:5173/' },
  { targetId: 'device', type: 'webview', url: 'http://localhost:3100/' },
  { targetId: 'panel', type: 'webview', url: 'https://example.com/' },
  { targetId: 'other', type: 'webview', url: 'https://other.example/' },
]
let upstream: http.Server
let upPort = 0
let relay: { port: number; close: () => void }
const opened: { url: string; who: Who }[] = []
const asked: string[] = []
let panelOpen = true
const typedIn: string[] = []
/** whether the page is kept behind another conversation, its keys given to it by Electron */
let behind = false
const keyedInto: string[] = []
/** whether the page takes a text written where its focus is */
let pageTakesText = false

beforeAll(async () => {
  upstream = http.createServer((req, res) => {
    const list = TARGETS.map((t) => ({ ...t, id: t.targetId, webSocketDebuggerUrl: `ws://127.0.0.1:${upPort}/devtools/page/${t.targetId}` }))
    res.end(JSON.stringify(req.url === '/json/version' ? { webSocketDebuggerUrl: `ws://127.0.0.1:${upPort}/devtools/browser/b` } : list))
  })
  new WebSocketServer({ server: upstream }).on('connection', (ws) =>
    ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString())
      asked.push(m.method)
      if (m.method === 'Target.setAutoAttach') {
        ws.send(JSON.stringify({ id: m.id, result: {} }))
        for (const t of TARGETS) ws.send(JSON.stringify({ method: 'Target.attachedToTarget', params: { sessionId: `s-${t.targetId}`, targetInfo: t, waitingForDebugger: false } }))
      } else if (m.method === 'Target.attachToTarget') {
        ws.send(JSON.stringify({ method: 'Target.attachedToTarget', params: { sessionId: 's-late', targetInfo: TARGETS[2], waitingForDebugger: false } }))
        ws.send(JSON.stringify({ id: m.id, result: { sessionId: 's-late' } }))
      } else if (m.method === 'Runtime.evaluate')
        ws.send(JSON.stringify({ id: m.id, sessionId: m.sessionId, result: { result: { type: 'boolean', value: pageTakesText } } }))
      else if (m.method === 'Target.getTargets') ws.send(JSON.stringify({ id: m.id, result: { targetInfos: TARGETS } }))
      else ws.send(JSON.stringify({ id: m.id, result: {} }))
    }),
  )
  await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
  upPort = (upstream.address() as AddressInfo).port
  relay = await startBrowserRelay({
    upstream: () => `http://127.0.0.1:${upPort}`,
    // The panel of the session's conversation, and another conversation's, kept behind it.
    pages: async (w) => new Set(w.session === 's1' ? (panelOpen ? ['panel'] : []) : ['other']),
    open: (url, who) => opened.push({ url, who }),
    typing: async (page) => void typedIn.push(page),
    keyInto: async (page, method) => behind && keyedInto.push(`${page} ${method}`) > 0,
  })
})

afterAll(() => {
  relay.close()
  upstream.close()
})

const who = { project: '/p/basta', session: 's1' }
const base = (): string => `127.0.0.1:${relay.port}/s/${tokenOf(who)}`

/** A client on the relay: what it sends, and every message it gets. */
const connect = async (): Promise<{ send: (m: object) => void; got: Record<string, unknown>[]; close: () => void }> => {
  const ws = new WebSocket(`ws://${base()}/devtools/browser/b`)
  const got: Record<string, unknown>[] = []
  ws.on('message', (raw) => got.push(JSON.parse(raw.toString())))
  await new Promise((r) => ws.on('open', r))
  return { send: (m) => ws.send(JSON.stringify(m)), got, close: () => ws.close() }
}
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 150))

describe("the relay to Jarvis's browser", () => {
  it("lists only its own conversation's panel page, as a tab, at its own address", async () => {
    const list = (await (await fetch(`http://${base()}/json/list`)).json()) as { id: string; type: string; webSocketDebuggerUrl: string }[]
    expect(list.map((t) => [t.id, t.type])).toEqual([['panel', 'page']])
    const theirs = (await (await fetch(`http://127.0.0.1:${relay.port}/s/${tokenOf({ project: '/p/ritmo', session: 's2' })}/json/list`)).json()) as { id: string }[]
    expect(theirs.map((t) => t.id)).toEqual(['other'])
    expect(list[0].webSocketDebuggerUrl).toBe(`ws://${base()}/devtools/page/panel`)
    const version = (await (await fetch(`http://${base()}/json/version`)).json()) as { webSocketDebuggerUrl: string }
    expect(version.webSocketDebuggerUrl).toBe(`ws://${base()}/devtools/browser/b`)
  })

  it("never shows Jarvis's window nor the device, and lets them go", async () => {
    const c = await connect()
    c.send({ id: 1, method: 'Target.setAutoAttach', params: { autoAttach: true, flatten: true } })
    c.send({ id: 2, method: 'Target.getTargets' })
    await settle()
    const attached = c.got.filter((m) => m.method === 'Target.attachedToTarget').map((m) => (m.params as { targetInfo: { targetId: string; type: string } }).targetInfo)
    expect(attached).toEqual([expect.objectContaining({ targetId: 'panel', type: 'page' })])
    const infos = (c.got.find((m) => m.id === 2)?.result as { targetInfos: { targetId: string }[] }).targetInfos
    expect(infos.map((t) => t.targetId)).toEqual(['panel'])
    expect(asked.filter((m) => m === 'Target.detachFromTarget')).toHaveLength(3)
    c.close()
  })

  it("writes a session's text into the page itself, the person's focus left alone", async () => {
    const c = await connect()
    c.send({ id: 1, method: 'Target.setAutoAttach', params: { autoAttach: true, flatten: true } })
    await settle()
    asked.length = 0
    typedIn.length = 0
    pageTakesText = true
    c.send({ id: 2, sessionId: 's-panel', method: 'Input.insertText', params: { text: 'Petites brioches' } })
    await settle()
    pageTakesText = false
    expect(asked).toEqual(['Runtime.evaluate'])
    expect(typedIn).toEqual([])
    expect(c.got.find((m) => m.id === 2)).toEqual({ id: 2, sessionId: 's-panel', result: {} })
    c.close()
  })

  it("gives the page the focus before a session's keys, so they never land in the person's own field", async () => {
    const c = await connect()
    c.send({ id: 1, method: 'Target.setAutoAttach', params: { autoAttach: true, flatten: true } })
    await settle()
    asked.length = 0
    typedIn.length = 0
    c.send({ id: 2, sessionId: 's-panel', method: 'Input.insertText', params: { text: 'x' } })
    c.send({ id: 3, sessionId: 's-panel', method: 'Input.dispatchKeyEvent', params: { type: 'keyDown', key: 'Enter' } })
    c.send({ id: 4, sessionId: 's-panel', method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x: 1, y: 1 } })
    await settle()
    expect(typedIn).toEqual(['panel', 'panel'])
    expect(asked).toEqual(['Runtime.evaluate', 'Input.insertText', 'Input.dispatchKeyEvent', 'Input.dispatchMouseEvent'])
    c.close()
  })

  it("gives a page kept behind another conversation its keys itself, never through the window's focus", async () => {
    const c = await connect()
    c.send({ id: 1, method: 'Target.setAutoAttach', params: { autoAttach: true, flatten: true } })
    await settle()
    asked.length = 0
    typedIn.length = 0
    behind = true
    c.send({ id: 2, sessionId: 's-panel', method: 'Input.dispatchKeyEvent', params: { type: 'keyDown', key: 'Enter' } })
    await settle()
    behind = false
    expect(keyedInto).toEqual(['panel Input.dispatchKeyEvent'])
    expect(typedIn).toEqual([])
    expect(asked).toEqual([])
    expect(c.got.find((m) => m.id === 2)?.result).toEqual({})
    c.close()
  })

  it('leaves the page to the person when asked to close it or the browser', async () => {
    const c = await connect()
    asked.length = 0
    c.send({ id: 3, method: 'Target.closeTarget', params: { targetId: 'panel' } })
    c.send({ id: 4, method: 'Browser.close' })
    await settle()
    expect(c.got.find((m) => m.id === 3)?.result).toEqual({ success: true })
    expect(asked).not.toContain('Target.closeTarget')
    expect(asked).not.toContain('Browser.close')
    c.close()
  })

  it("never raises Jarvis's window over the person's work: bringing the page to the front is answered, not sent", async () => {
    const c = await connect()
    c.send({ id: 6, method: 'Page.bringToFront', sessionId: 's1' })
    c.send({ id: 7, method: 'Target.activateTarget', params: { targetId: 'panel' } })
    await settle()
    expect(c.got.find((m) => m.id === 6)?.result).toEqual({})
    expect(c.got.find((m) => m.id === 7)?.result).toEqual({})
    expect(asked).not.toContain('Page.bringToFront')
    expect(asked).not.toContain('Target.activateTarget')
    c.close()
  })

  it("never sizes the page in the person's panel: a viewport set by the session is answered, not sent", async () => {
    const c = await connect()
    c.send({ id: 8, method: 'Emulation.setDeviceMetricsOverride', sessionId: 's1', params: { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false } })
    await settle()
    expect(c.got.find((m) => m.id === 8)?.result).toEqual({})
    expect(asked).not.toContain('Emulation.setDeviceMetricsOverride')
    c.close()
  })

  it("opens the panel on the session's project for a new tab, and answers with its page", async () => {
    panelOpen = false
    setTimeout(() => (panelOpen = true), 300)
    const c = await connect()
    c.send({ id: 5, method: 'Target.createTarget', params: { url: 'about:blank' } })
    await new Promise((r) => setTimeout(r, 1000))
    expect(opened).toEqual([{ url: '', who }])
    expect(c.got.find((m) => m.id === 5)?.result).toEqual({ targetId: 'panel' })
    // Told of the page before the answer: Playwright looks for it there.
    const told = c.got.findIndex((m) => m.method === 'Target.attachedToTarget')
    expect(told).toBeGreaterThanOrEqual(0)
    expect(told).toBeLessThan(c.got.findIndex((m) => m.id === 5))
    c.close()
  })
})
