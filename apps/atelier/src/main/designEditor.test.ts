import { afterEach, describe, expect, it } from 'vitest'
import http from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { boxOf, changesDocument, designDoor, designFile, findDesignTool, patchBridge, placed, screenshotCall, shotAnswer, shotFrame, withNote } from './designEditor'

const listen = (s: http.Server): Promise<number> => new Promise((done) => s.listen(0, '127.0.0.1', () => done((s.address() as { port: number }).port)))
const get = (port: number, path: string): Promise<{ status: number; body: string; type: string }> =>
  new Promise((done) =>
    http.get({ host: '127.0.0.1', port, path }, (r) => {
      let body = ''
      r.on('data', (d) => (body += d))
      r.on('end', () => done({ status: r.statusCode ?? 0, body, type: String(r.headers['content-type'] ?? '') }))
    }),
  )

const servers: http.Server[] = []
afterEach(() => servers.splice(0).forEach((s) => s.close()))

function bundle(): string {
  const dir = mkdtempSync(join(tmpdir(), 'op-bundle-'))
  mkdirSync(join(dir, 'canvaskit'))
  writeFileSync(join(dir, 'canvaskit', 'canvaskit.js'), 'ck')
  writeFileSync(join(dir, 'op_host_web.js'), 'host')
  writeFileSync(join(dir, 'secret.txt'), 'no')
  return dir
}

describe('the design tool', () => {
  it("serves the drawing engine's files itself and passes the rest to the editor", async () => {
    const upstream = http.createServer((req, res) => res.end(`editor:${req.url}`))
    servers.push(upstream)
    const door = designDoor(bundle(), await listen(upstream))
    servers.push(door)
    const port = await listen(door)
    expect(await get(port, '/canvaskit/canvaskit.js')).toMatchObject({ status: 200, body: 'ck', type: 'text/javascript' })
    expect(await get(port, '/pkg/op_host_web.js')).toMatchObject({ status: 200, body: 'editor:/pkg/op_host_web.js' })
    expect(await get(port, '/mcp')).toMatchObject({ body: 'editor:/mcp' })
  })

  it('never serves a file outside the engine folder', async () => {
    const door = designDoor(bundle(), 1)
    servers.push(door)
    const port = await listen(door)
    // A path climbing out is no longer under /canvaskit/: it goes to the editor, never to the disk.
    for (const path of ['/canvaskit/../secret.txt', '/canvaskit/%2e%2e/secret.txt', '/canvaskit/..%2fsecret.txt']) expect((await get(port, path)).body).not.toBe('no')
    expect((await get(port, '/canvaskit/missing.js')).status).toBe(404)
  })

  it('is found only with both its app and its web build', () => {
    const data = mkdtempSync(join(tmpdir(), 'op-data-'))
    const was = { ...process.env }
    delete process.env.OPENPENCIL_DESKTOP_BIN
    delete process.env.OPENPENCIL_WEB_BUNDLE_DIR
    process.env.OPENPENCIL_HOME = join(data, 'openpencil')
    try {
      expect(findDesignTool(data, data)).toBeNull()
      const bin = join(data, 'openpencil', 'OpenPencil.app', 'Contents', 'MacOS')
      mkdirSync(bin, { recursive: true })
      writeFileSync(join(bin, 'openpencil-desktop'), '')
      expect(findDesignTool(data, data)).toBeNull()
      const web = join(data, 'openpencil', 'web-bundle', 'canvaskit')
      mkdirSync(web, { recursive: true })
      writeFileSync(join(web, 'canvaskit.js'), '')
      writeFileSync(join(data, 'openpencil', 'web-bundle', 'op_host_web.js'), '')
      expect(findDesignTool(data, data)).toEqual({ bin: join(bin, 'openpencil-desktop'), bundle: join(data, 'openpencil', 'web-bundle') })
    } finally {
      process.env = was
    }
  })

  it("makes the project's design file the first time, and keeps it after", () => {
    const project = mkdtempSync(join(tmpdir(), 'op-project-'))
    const file = designFile(project)
    expect(file).toBe(join(project, '.jarvis', 'design', 'design.op'))
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ children: [] })
    writeFileSync(file, '{"kept":true}')
    designFile(project)
    expect(readFileSync(file, 'utf8')).toBe('{"kept":true}')
  })
})

// The lines of OpenPencil 0.8.5's op_ck_bridge.js the weights patch rewrites, as they are upstream.
const BRIDGE_SOURCE = [
  'export async function opCkInit(canvasId) {',
  "  const CK = await CanvasKitInit({ locateFile: (f) => '/canvaskit/' + f });",
  '  const registeredFamilyFont = (key, tf, sz, italic) => {',
  "    const cacheKey = key + '\\n' + sz;",
  '    let f = registeredFamilyFontCache.get(cacheKey);',
  '    if (!f) {',
  '      f = new CK.Font(tf, sz);',
  '    }',
  '  };',
  '    drawText(t, family, x, y, sz, weight, italic, r, g, b, a) {',
  '      const p = fillPaint(r, g, b, a);',
  '      if (weight >= 600 && isPaintStyle(CK.PaintStyle.StrokeAndFill)) {',
  '        setPaintStyle(p, CK.PaintStyle.StrokeAndFill);',
  '        p.setStrokeWidth(sz * 0.06);',
  '      }',
  '      let cx = x;',
  '      for (const seg of covSegs) {',
  '          const f = registeredFamilyFont(familyEntry.key, familyEntry.tf, sz, italic);',
  '      }',
  '    },',
  '            includeFontMetrics(registeredFamilyFont(familyEntry.key, familyEntry.tf, sz, italic));',
  '          const f = registeredFamilyFont(familyEntry.key, familyEntry.tf, sz, italic);',
  '}',
  '',
].join('\n')
const BRIDGE_PATH = '/pkg/snippets/op-host-web-0123/src/op_ck_bridge.js'

describe('the font weights patch', () => {
  it('gives every bundled-family font the weight, and drops the faux bold over a real heavy face', () => {
    const out = patchBridge(BRIDGE_SOURCE)
    expect(out).not.toBeNull()
    expect(out).toContain("fetch('/jarvis-fonts/manifest.json')")
    expect(out).toContain('const registeredFamilyFont = (key, tf, sz, italic, weight, entry) => {')
    expect(out).toContain('f = new CK.Font(face ? face.tf : tf, sz);')
    expect(out!.split('registeredFamilyFont(familyEntry.key, familyEntry.tf, sz, italic, weight, familyEntry)')).toHaveLength(4)
    expect(out).toContain('if (!jarvisWeightFace(familyEntry, weight) && weight >= 600')
    expect(out).not.toContain('registeredFamilyFont(familyEntry.key, familyEntry.tf, sz, italic)')
  })

  it("leaves a bridge it doesn't recognize alone", () => {
    expect(patchBridge(BRIDGE_SOURCE.replace('const cacheKey', 'const key2'))).toBeNull()
    expect(patchBridge(BRIDGE_SOURCE.replace('          const f = registeredFamilyFont(familyEntry.key, familyEntry.tf, sz, italic);\n}', '}'))).toBeNull()
  })

  it('serves the bridge patched, or as it is when it no longer matches', async () => {
    let source = BRIDGE_SOURCE
    const upstream = http.createServer((req, res) => res.end(req.url === BRIDGE_PATH ? source : 'other'))
    servers.push(upstream)
    const door = designDoor(bundle(), await listen(upstream))
    servers.push(door)
    const port = await listen(door)
    expect(await get(port, BRIDGE_PATH)).toMatchObject({ status: 200, body: patchBridge(BRIDGE_SOURCE), type: 'text/javascript' })
    source = 'export const changed = true\n'
    expect(await get(port, BRIDGE_PATH)).toMatchObject({ status: 200, body: source })
  })

  it('serves the static weights, and nothing outside their folder', async () => {
    const dir = bundle()
    const fonts = join(dir, 'fonts')
    mkdirSync(fonts)
    writeFileSync(join(fonts, 'manifest.json'), '{"manrope":{"600":"Manrope-VF-600.ttf"}}')
    writeFileSync(join(fonts, 'Manrope-VF-600.ttf'), 'ttf')
    const door = designDoor(dir, 1, fonts)
    servers.push(door)
    const port = await listen(door)
    expect(await get(port, '/jarvis-fonts/manifest.json')).toMatchObject({ status: 200, type: 'application/json' })
    expect(await get(port, '/jarvis-fonts/Manrope-VF-600.ttf')).toMatchObject({ status: 200, body: 'ttf', type: 'font/ttf' })
    for (const path of ['/jarvis-fonts/../secret.txt', '/jarvis-fonts/%2e%2e/secret.txt', '/jarvis-fonts/..%2fsecret.txt']) expect((await get(port, path)).body).not.toBe('no')
    expect((await get(port, '/jarvis-fonts/missing.ttf')).status).toBe(404)
  })
})

describe('changesDocument', () => {
  const call = (name: string): string => JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: {} } })
  it("saves after a call that may change the design, never after a read nor the protocol's own messages", () => {
    expect(changesDocument(call('upsert_variables'))).toBe(true)
    expect(changesDocument(call('batch_design'))).toBe(true)
    expect(changesDocument(call('set_themes'))).toBe(true)
    expect(changesDocument(call('get_variables'))).toBe(false)
    expect(changesDocument(call('list_pages'))).toBe(false)
    expect(changesDocument(call('export_nodes'))).toBe(false)
    expect(changesDocument(call('save_document'))).toBe(false)
    expect(changesDocument(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }))).toBe(false)
    expect(changesDocument(JSON.stringify([JSON.parse(call('get_node')), JSON.parse(call('insert_node'))]))).toBe(true)
    expect(changesDocument('not json')).toBe(false)
  })
})

describe("get_screenshot drawn by the editor", () => {
  const layout = [
    { id: 'n1', x: 100, y: 100, width: 520, height: 420, children: [{ id: 'n3', x: 132, y: 190, width: 172, height: 42 }] },
    { id: 'n9', x: 900, y: -200, width: 300, height: 200 },
  ]

  it("finds a node's box, nested or not, and the page's for root", () => {
    expect(boxOf(layout, 'n3')).toEqual({ x: 132, y: 190, width: 172, height: 42 })
    expect(boxOf(layout, 'n9')).toEqual({ x: 900, y: -200, width: 300, height: 200 })
    expect(boxOf(layout, 'root')).toEqual({ x: 100, y: -200, width: 1100, height: 720 })
    expect(boxOf(layout, 'missing')).toBeNull()
    expect(boxOf([], 'root')).toBeNull()
  })

  it('moves only the active page, so the node lands at the same spot every time', () => {
    const doc = { document: { pages: [{ children: [{ id: 'a', x: 5, y: 5 }] }, { children: [{ id: 'n1', x: 100, y: 100 }, { id: 'n9', x: 900, y: -200 }] }], children: [] }, activePageIndex: 1 }
    const out = placed(doc, { x: 132, y: 190, width: 172, height: 42 }) as typeof doc
    expect(out.document.pages[1].children).toEqual([{ id: 'n1', x: 48, y: -70 }, { id: 'n9', x: 848, y: -370 }])
    expect(out.document.pages[0].children).toEqual([{ id: 'a', x: 5, y: 5 }])
    expect(doc.document.pages[1].children[0].x).toBe(100)
    const flat = placed({ document: { children: [{ id: 'n1' }] } }, { x: 0, y: 0, width: 1, height: 1 }) as { document: { children: unknown[] } }
    expect(flat.document.children).toEqual([{ id: 'n1', x: 80, y: 20 }])
  })

  it('draws a small node at twice its size and a big board smaller, cropped where the editor shows it', () => {
    expect(shotFrame({ x: 0, y: 0, width: 172, height: 42 })).toEqual({ view: { width: 1000, height: 800 }, zoom: 2, crop: { x: 640, y: 120, width: 344, height: 84 } })
    const big = shotFrame({ x: 0, y: 0, width: 1440, height: 4000 })
    expect(big.zoom).toBe(1)
    expect(big.view).toEqual({ width: 1820, height: 4200 })
    expect(big.crop).toEqual({ x: 320, y: 60, width: 1440, height: 4000 })
  })

  it('answers only a lone get_screenshot call', () => {
    const call = { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'get_screenshot', arguments: { nodeId: 'n3' } } }
    expect(screenshotCall(JSON.stringify(call))).toEqual({ id: 7, nodeId: 'n3' })
    expect(screenshotCall(JSON.stringify([call]))).toBeNull()
    expect(screenshotCall(JSON.stringify({ ...call, params: { name: 'get_node', arguments: { nodeId: 'n3' } } }))).toBeNull()
    expect(screenshotCall('nope')).toBeNull()
    const answer = JSON.parse(shotAnswer(7, 'n3', Buffer.from('png'), { x: 0, y: 0, width: 172, height: 42 }))
    expect(answer).toMatchObject({ id: 7, result: { content: [{ type: 'image', data: Buffer.from('png').toString('base64'), mimeType: 'image/png' }, { type: 'text' }] } })
  })

  it("says when the image is the server's, as JSON or as events, and never on an error", () => {
    const image = { jsonrpc: '2.0', id: 1, result: { content: [{ type: 'image', data: 'x' }] } }
    expect(JSON.parse(withNote(JSON.stringify(image), 'server render')).result.content[1]).toEqual({ type: 'text', text: 'server render' })
    const events = withNote(`event: message\ndata: ${JSON.stringify(image)}\n\n`, 'server render')
    expect(JSON.parse(events.split('\n')[1].slice(5)).result.content[1].text).toBe('server render')
    const error = JSON.stringify({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: 'Error: not found' }], isError: true } })
    expect(withNote(error, 'server render')).toBe(error)
  })

  it("gives the hidden editor its own document and keeps what it sends from the person's editor", async () => {
    const seen: string[] = []
    const upstream = http.createServer((req, res) => {
      seen.push(`${req.method} ${req.url}`)
      res.end('editor')
    })
    servers.push(upstream)
    const door = designDoor(bundle(), await listen(upstream), undefined, { document: () => ({ moved: true }) })
    servers.push(door)
    const port = await listen(door)
    expect(JSON.parse((await get(port, '/api/mcp/document')).body)).toEqual({ moved: true })
    const posted = await new Promise<string>((done) => {
      const r = http.request({ host: '127.0.0.1', port, path: '/api/mcp/selection', method: 'POST' }, (res) => {
        let body = ''
        res.on('data', (d) => (body += d))
        res.on('end', () => done(body))
      })
      r.end('{"selectedIds":["n1"]}')
    })
    expect(posted).toBe('{"ok":true}')
    expect(await get(port, '/api/mcp/version')).toMatchObject({ body: 'editor' })
    expect(seen).toEqual(['GET /api/mcp/version'])
  })
})
