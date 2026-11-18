import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { deflateSync } from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { WDA_SETTING, pictureOf, wdaClient } from '../shared/iphone.mjs'
import { flat, phoneTools } from './phone.mjs'

/* A PNG of one colour, or with a dark band across: what WDA's /screenshot sends, base64. */
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (b: Buffer): number => {
  let c = 0xffffffff
  for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type: string, data: Buffer): Buffer => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const sum = Buffer.alloc(4)
  sum.writeUInt32BE(crc(body))
  return Buffer.concat([len, body, sum])
}
const png = (width: number, height: number, band: boolean): Buffer => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  const rows: number[] = []
  for (let y = 0; y < height; y += 1) {
    rows.push(0)
    const dark = band && y > height / 3 && y < (2 * height) / 3
    for (let x = 0; x < width; x += 1) rows.push(...(dark ? [20, 20, 20] : [255, 255, 255]))
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.from(rows))), chunk('IEND', Buffer.alloc(0))])
}
const SCREEN = png(60, 120, true).toString('base64')
const WHITE = png(60, 120, false).toString('base64')

const TREE = {
  type: 'XCUIElementTypeApplication',
  label: 'iScanner',
  rect: { x: 0, y: 0, width: 430, height: 932 },
  children: [
    { type: 'XCUIElementTypeButton', label: 'Autoriser', isVisible: '1', rect: { x: 20, y: 670, width: 390, height: 48 } },
    { type: 'XCUIElementTypeButton', label: 'Refuser', isVisible: '1', rect: { x: 20, y: 725, width: 390, height: 48 } },
  ],
}

type Route = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>
const json = (value: unknown) => (_req: IncomingMessage, res: ServerResponse) => {
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ value, sessionId: 's1' }))
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * A fake WebDriverAgent on 127.0.0.1. `serial`: one request at a time, like WDA's main thread. It counts what it was
 * asked and how many requests it held at once.
 */
type Fake = { url: string; asked: string[]; most: number; server: Server; kill: () => void }
const fakes: Fake[] = []
async function fakeWda(over: Record<string, Route> = {}, { serial = true, delay = {} as Record<string, number> } = {}): Promise<Fake> {
  const routes: Record<string, Route> = {
    'GET /status': json({ ready: true, sessionId: 's1' }),
    'GET /wda/screen': json({ screenSize: { width: 430, height: 932 }, scale: 3 }),
    'GET /screenshot': json(SCREEN),
    'GET /source': json(TREE),
    'GET /wda/activeAppInfo': json({ bundleId: 'com.zuletteran.scannerfree' }),
    'GET /alert/text': (_q, res) => void res.writeHead(404).end(JSON.stringify({ value: { error: 'no such alert', message: 'An attempt was made to operate on a modal dialog when one was not open' } })),
    'POST /wda/homescreen': json(null),
    'POST /session/s1/actions': json(null),
    ...over,
  }
  let inFlight = 0
  let line = Promise.resolve()
  const fake: Fake = { url: '', asked: [], most: 0, server: null as unknown as Server, kill: () => undefined }
  const sockets = new Set<import('node:net').Socket>()
  const server = createServer((req, res) => {
    const key = `${req.method} ${(req.url ?? '').split('?')[0]}`
    fake.asked.push(key)
    const handle = async () => {
      inFlight += 1
      fake.most = Math.max(fake.most, inFlight)
      try {
        await pause(delay[key] ?? 0)
        const route = routes[key]
        if (route) await route(req, res)
        else res.writeHead(404).end('{}')
      } finally {
        inFlight -= 1
      }
    }
    if (serial) line = line.then(handle, handle)
    else void handle()
  })
  server.on('connection', (s) => {
    sockets.add(s)
    s.on('close', () => sockets.delete(s))
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  fake.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  fake.server = server
  fake.kill = () => {
    server.close()
    for (const s of sockets) s.destroy()
  }
  fakes.push(fake)
  return fake
}
afterEach(() => {
  for (const f of fakes.splice(0)) f.kill()
})

/** The tools of a session on this fake; `restart` is what Jarvis's main process does on `phone`. */
function tools(fake: Fake, restart: () => Promise<unknown> = async () => ({ ok: false, reason: 'unreachable' })) {
  const settings: Record<string, string> = { [WDA_SETTING]: JSON.stringify({ url: fake.url }) }
  const asked: string[] = []
  const run = phoneTools({
    setting: (k: string) => settings[k] ?? '',
    request: async (step: string) => {
      asked.push(step)
      const r = (await restart()) as { ok: boolean; url?: string }
      if (r.ok && r.url) settings[WDA_SETTING] = JSON.stringify({ url: r.url })
      return r
    },
    timeout: 400,
  })
  return { run, asked }
}
type Result = { content: { type: string; text?: string; data?: string }[]; isError: boolean }
const textOf = (r: Result): string => r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n')
const hasImage = (r: Result): boolean => r.content.some((c) => c.type === 'image')

describe('pictureOf: a screenshot is a picture or an error, never undefined', () => {
  it('decodes a PNG and refuses what is missing or not a picture', () => {
    expect(pictureOf(SCREEN).subarray(1, 4).toString()).toBe('PNG')
    expect(() => pictureOf(undefined)).toThrow(/without a picture/)
    expect(() => pictureOf('')).toThrow(/without a picture/)
    expect(() => pictureOf(Buffer.from('<html>busy</html>'.repeat(10)).toString('base64'))).toThrow(/aren't a picture/)
  })
})

describe('flat: a blank screenshot is told', () => {
  const bmp = (pixels: number[][]): Buffer => {
    const b = Buffer.alloc(54 + pixels.length * 4)
    b.write('BM', 0, 'latin1')
    b.writeUInt32LE(54, 10)
    b.writeInt32LE(pixels.length, 18)
    b.writeInt32LE(-1, 22)
    b.writeUInt16LE(24, 28)
    pixels.forEach((p, i) => b.set(p, 54 + i * 3))
    return b
  }
  it('one colour is flat, a dark pixel is not', () => {
    expect(flat(bmp([[255, 255, 255], [254, 255, 253], [255, 255, 255], [255, 255, 255]]))).toBe(true)
    expect(flat(bmp([[255, 255, 255], [20, 20, 20], [255, 255, 255], [255, 255, 255]]))).toBe(false)
    expect(flat(Buffer.from('nope'))).toBe(false)
  })
})

describe('phone_screen on a healthy driver', () => {
  it('gives the picture and the elements, one request at a time', async () => {
    const fake = await fakeWda()
    const r = (await tools(fake).run('phone_screen', {})) as Result
    expect(r.isError).toBe(false)
    expect(hasImage(r)).toBe(true)
    expect(textOf(r)).toContain('[1] Button "Autoriser" (215, 694)')
    expect(textOf(r)).not.toMatch(/flat colour/)
    expect(fake.most).toBe(1)
    // No /status before each tool: a round trip saved; the tree skips the attributes fetched one element at a time.
    expect(fake.asked).not.toContain('GET /status')
  })

  it('says when the picture is one flat colour, and still lists the elements', async () => {
    const fake = await fakeWda({ 'GET /screenshot': json(WHITE) })
    const r = (await tools(fake).run('phone_screen', {})) as Result
    expect(textOf(r)).toMatch(/one flat colour/)
    expect(textOf(r)).toContain('"Refuser"')
  })

  it('with `elements: false`, the picture alone: no tree asked', async () => {
    const fake = await fakeWda()
    const { run } = tools(fake)
    const r = (await run('phone_screen', { elements: false })) as Result
    expect(hasImage(r)).toBe(true)
    expect(fake.asked).not.toContain('GET /source')
    expect(textOf(r)).toMatch(/elements not read/)
    // Its refs aren't stale ones: a tap by ref asks for a full phone_screen.
    expect(textOf((await run('phone_tap', { ref: 1 })) as Result)).toMatch(/No element 1/)
  })
})

describe('what broke on the real iPhone (2026-11-18)', () => {
  it('a screenshot without a value: the elements still come, with why the picture is missing', async () => {
    const fake = await fakeWda({ 'GET /screenshot': json(null) })
    const r = (await tools(fake).run('phone_screen', {})) as Result
    expect(r.isError).toBe(false)
    expect(hasImage(r)).toBe(false)
    expect(textOf(r)).toMatch(/screenshot unavailable: \/screenshot came back without a picture/)
    expect(textOf(r)).toContain('"Autoriser"')
    expect(textOf(r)).not.toMatch(/undefined/)
  })

  it('a screenshot whose body stops halfway: a timeout said, not undefined', async () => {
    const fake = await fakeWda(
      {
        'GET /screenshot': async (_q, res) => {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.write('{"value":"iVBORw0KGgo')
          await pause(1500)
          res.end('"}')
        },
      },
      { serial: false },
    )
    const r = (await tools(fake).run('phone_screen', { save: '/tmp/never-written-jarvis-test.png' })) as Result
    expect(textOf(r)).toMatch(/screenshot unavailable: \/screenshot: its answer stopped coming within/)
    expect(textOf(r)).toMatch(/Nothing kept at/)
    expect(textOf(r)).toContain('"Refuser"')
  })

  it('a tree that never comes: the picture, and the list said unavailable', async () => {
    const fake = await fakeWda({ 'GET /source': () => new Promise(() => undefined) }, { serial: false })
    const r = (await tools(fake).run('phone_screen', {})) as Result
    expect(r.isError).toBe(false)
    expect(hasImage(r)).toBe(true)
    expect(textOf(r)).toMatch(/element list unavailable: \/source: no answer within/)
  })

  it('a driver that dies mid-call: Jarvis starts it again, once, and the call is made again', async () => {
    // WDA quits while it is asked to go home: the connection drops, nothing listens any more.
    const dying: Fake = await fakeWda({ 'POST /wda/homescreen': () => dying.kill() })
    const fresh = await fakeWda()
    let restarts = 0
    const { run, asked } = tools(dying, async () => {
      restarts += 1
      return { ok: true, url: fresh.url }
    })
    const r = (await run('phone_home', {})) as Result
    expect(r.isError).toBe(false)
    expect(textOf(r)).toMatch(/driver had stopped answering .*Jarvis started it again\.\nOn the home screen\./s)
    expect(asked).toEqual(['phone'])
    expect(restarts).toBe(1)
    expect(fresh.asked).toContain('POST /wda/homescreen')
  })

  it('a driver hung on a screen (nothing answers, not even its status): restarted, then the screen comes', async () => {
    const hung = await fakeWda({ 'GET /screenshot': () => new Promise(() => undefined) })
    const fresh = await fakeWda()
    const { run, asked } = tools(hung, async () => ({ ok: true, url: fresh.url }))
    const r = (await run('phone_screen', {})) as Result
    expect(asked).toEqual(['phone'])
    expect(hasImage(r)).toBe(true)
    expect(textOf(r)).toMatch(/Jarvis started it again/)
    expect(textOf(r)).toContain('"Autoriser"')
  })

  it('a tap when the driver is gone: restarted, but never tapped twice', async () => {
    const gone = await fakeWda()
    const fresh = await fakeWda()
    const { run } = tools(gone, async () => ({ ok: true, url: fresh.url }))
    await run('phone_screen', {})
    gone.kill()
    const r = (await run('phone_tap', { x: 100, y: 100 })) as Result
    expect(r.isError).toBe(true)
    expect(textOf(r)).toMatch(/may not have happened: call phone_screen/)
    expect(fresh.asked).not.toContain('POST /session/s1/actions')
  })

  it("a driver gone that won't start again: plain words, what to do", async () => {
    const gone = await fakeWda()
    const { run } = tools(gone)
    gone.kill()
    const r = (await run('phone_home', {})) as Result
    expect(r.isError).toBe(true)
    expect(textOf(r)).toMatch(/stopped answering \(\/wda\/homescreen: the driver can't be reached \(ECONNREFUSED/)
    expect(textOf(r)).toMatch(/unlocked and on the same Wi-Fi/)
  })

  it('WDA saying no is not a dead driver: no restart', async () => {
    const fake = await fakeWda({ 'POST /wda/homescreen': (_q, res) => void res.writeHead(500).end(JSON.stringify({ value: { error: 'unknown error', message: 'Could not go home' } })) })
    const { run, asked } = tools(fake)
    const r = (await run('phone_home', {})) as Result
    expect(textOf(r)).toBe("The iPhone didn't do it: /wda/homescreen: Could not go home")
    expect(asked).toEqual([])
  })
})

describe('speed: WDA answers one request at a time', () => {
  it('sending them together saves nothing; reading the picture alone saves the tree', async () => {
    const delay = { 'GET /screenshot': 150, 'GET /source': 250, 'GET /wda/activeAppInfo': 20, 'GET /alert/text': 20, 'GET /wda/screen': 10 }
    const fake = await fakeWda({}, { delay })
    // The old way: everything at once, on a driver that takes them one by one.
    const w = wdaClient(fake.url, 2000)
    let t = performance.now()
    await Promise.all([fetch(`${fake.url}/screenshot`), fetch(`${fake.url}/source`), fetch(`${fake.url}/wda/activeAppInfo`), fetch(`${fake.url}/alert/text`)])
    const together = performance.now() - t
    t = performance.now()
    await w.screenshot()
    await w.source()
    await w.activeApp()
    await w.alertText()
    const inTurn = performance.now() - t
    expect(inTurn).toBeLessThan(together + 60)

    const { run } = tools(fake)
    await run('phone_screen', {}) // the screen's size, read once
    t = performance.now()
    await run('phone_screen', { elements: false })
    const pictureOnly = performance.now() - t
    t = performance.now()
    await run('phone_screen', {})
    const full = performance.now() - t
    expect(full - pictureOnly).toBeGreaterThan(200)
  })
})
