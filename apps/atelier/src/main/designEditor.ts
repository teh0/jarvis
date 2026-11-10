import { spawn, type ChildProcess } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import { homedir } from 'node:os'
import { basename, dirname, extname, join, normalize, sep } from 'node:path'

/**
 * The design tool (Theo, 2026-11-05: « intégrer le figma like dans le menu des outils »): OpenPencil's editor, open
 * source, shown in the right-hand panel on the project's design file, `.jarvis/design/design.op` — the file stays in
 * the repo, the editor is only its window. Its desktop binary serves the editor's web build and its MCP over HTTP;
 * it leaves out the drawing engine's own files (`/canvaskit/`), so a door in front serves them and passes the rest on.
 * One editor at a time: another project's file stops the last.
 */

/** Where OpenPencil is found: its app and the editor's web build (extracted from its web image, see scripts/). */
export type DesignTool = { bin: string; bundle: string }

const TYPES: Record<string, string> = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.ttf': 'font/ttf' }

/** The app and the web build, from the environment, or Jarvis's own folder, or the Applications. */
export function findDesignTool(data: string, home = homedir()): DesignTool | null {
  const roots = [process.env.OPENPENCIL_HOME, join(data, 'openpencil'), join(home, '.jarvis', 'openpencil')].filter((x): x is string => !!x)
  const bins = [process.env.OPENPENCIL_DESKTOP_BIN, ...roots.map((r) => join(r, 'OpenPencil.app/Contents/MacOS/openpencil-desktop')), ...(home === homedir() ? ['/Applications/OpenPencil.app/Contents/MacOS/openpencil-desktop'] : [])]
  const bundles = [process.env.OPENPENCIL_WEB_BUNDLE_DIR, ...roots.map((r) => join(r, 'web-bundle'))]
  const bin = bins.find((b): b is string => !!b && existsSync(b))
  const bundle = bundles.find((b): b is string => !!b && existsSync(join(b, 'op_host_web.js')) && existsSync(join(b, 'canvaskit', 'canvaskit.js')))
  return bin && bundle ? { bin, bundle } : null
}

/** A port nobody listens on — never 3100, which serve-sim takes for itself. */
const freePort = (): Promise<number> =>
  new Promise((done, fail) => {
    const s = net.createServer()
    s.once('error', fail)
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as net.AddressInfo).port
      s.close(() => done(port))
    })
  })

/**
 * Real font weights in the editor. OpenPencil 0.8.5 draws a bundled family (Manrope, Inter…) with one CanvasKit
 * typeface made from its variable .ttf, and CanvasKit 0.40 can't set a variation on a `CK.Font`: every weight came
 * out at the font's default instance — Manrope all ExtraLight, Inter never bold, only a faux bold stroke past 600.
 * Jarvis makes static instances per weight at install (scripts/openpencil-weights.py, in `jarvis-fonts/` beside the
 * web build) and the door serves the editor's text bridge with this patch: a bundled family's text picks the nearest
 * static weight — loaded on first use, synchronously, so the layout's measures and the drawing always use the same
 * face — and drops the faux bold when it has a real one. Anything else (imported, system fonts) is left as it was.
 * Every edit must find its anchor exactly as many times as expected, or the bridge is served unchanged: an OpenPencil
 * update that moves this code loses the weights, never the editor.
 */
const BRIDGE_EDITS: { find: string; replace: string; count: number }[] = [
  {
    find: "  const CK = await CanvasKitInit({ locateFile: (f) => '/canvaskit/' + f });\n",
    replace:
      "  const CK = await CanvasKitInit({ locateFile: (f) => '/canvaskit/' + f });\n" +
      "  // Jarvis: the static weights of the bundled variable fonts, served by Jarvis's door ({ family: { weight: file } }).\n" +
      "  const jarvisFontManifest = await fetch('/jarvis-fonts/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));\n",
    count: 1,
  },
  {
    find: "  const registeredFamilyFont = (key, tf, sz, italic) => {\n    const cacheKey = key + '\\n' + sz;\n    let f = registeredFamilyFontCache.get(cacheKey);\n    if (!f) {\n      f = new CK.Font(tf, sz);\n",
    replace: [
      '  // Jarvis: the static face nearest `weight` for a bundled family, or null (then the variable face, as before).',
      '  // Loaded on first use with a synchronous request so measure and draw never disagree while it arrives.',
      '  const jarvisWeightFaces = new Map();',
      '  const jarvisWeightFace = (entry, weight) => {',
      "    if (!entry || entry.source !== 'bundled') return null;",
      '    const files = jarvisFontManifest && jarvisFontManifest[entry.familyKey];',
      '    if (!files) return null;',
      '    const want = Number(weight) || 400;',
      '    let best = null;',
      '    for (const w of Object.keys(files).map(Number)) if (best === null || Math.abs(w - want) < Math.abs(best - want)) best = w;',
      '    if (best === null) return null;',
      "    const id = entry.familyKey + '\\n' + best;",
      '    if (!jarvisWeightFaces.has(id)) {',
      '      let tf = null;',
      '      try {',
      '        const xhr = new XMLHttpRequest();',
      "        xhr.open('GET', '/jarvis-fonts/' + encodeURIComponent(files[best]), false);",
      "        xhr.overrideMimeType('text/plain; charset=x-user-defined');",
      '        xhr.send();',
      '        if (xhr.status === 200) {',
      '          const s = xhr.responseText;',
      '          const bytes = new Uint8Array(s.length);',
      '          for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i) & 0xff;',
      '          tf = CK.Typeface.MakeFreeTypeFaceFromData(bytes.buffer);',
      '        }',
      '      } catch (e) {',
      '        tf = null;',
      '      }',
      '      jarvisWeightFaces.set(id, tf ? { weight: best, tf } : null);',
      '    }',
      '    return jarvisWeightFaces.get(id);',
      '  };',
      '  const registeredFamilyFont = (key, tf, sz, italic, weight, entry) => {',
      '    const face = jarvisWeightFace(entry, weight);',
      "    const cacheKey = key + '\\n' + sz + (face ? '\\n' + face.weight : '');",
      '    let f = registeredFamilyFontCache.get(cacheKey);',
      '    if (!f) {',
      '      f = new CK.Font(face ? face.tf : tf, sz);',
      '',
    ].join('\n'),
    count: 1,
  },
  // Draw, line metrics and measure: the same face, chosen by the same weight.
  { find: 'registeredFamilyFont(familyEntry.key, familyEntry.tf, sz, italic)', replace: 'registeredFamilyFont(familyEntry.key, familyEntry.tf, sz, italic, weight, familyEntry)', count: 3 },
  // A real heavy face needs no faux bold on top.
  {
    find: '      const p = fillPaint(r, g, b, a);\n      if (weight >= 600 && isPaintStyle(CK.PaintStyle.StrokeAndFill)) {\n        setPaintStyle(p, CK.PaintStyle.StrokeAndFill);\n        p.setStrokeWidth(sz * 0.06);\n      }\n      let cx = x;\n      for (const seg of covSegs) {\n',
    replace: '      const p = fillPaint(r, g, b, a);\n      if (!jarvisWeightFace(familyEntry, weight) && weight >= 600 && isPaintStyle(CK.PaintStyle.StrokeAndFill)) {\n        setPaintStyle(p, CK.PaintStyle.StrokeAndFill);\n        p.setStrokeWidth(sz * 0.06);\n      }\n      let cx = x;\n      for (const seg of covSegs) {\n',
    count: 1,
  },
]

/** The editor's text bridge with Jarvis's weights, or null when it isn't the code the patch was written for. */
export function patchBridge(source: string): string | null {
  let out = source
  for (const edit of BRIDGE_EDITS) {
    if (out.split(edit.find).length - 1 !== edit.count) return null
    out = out.split(edit.find).join(edit.replace)
  }
  return out
}

const BRIDGE = /\/snippets\/[^/]+\/src\/op_ck_bridge\.js$/

/**
 * The door in front of the editor: `/canvaskit/` from the web build, `/jarvis-fonts/` from the static weights, the
 * text bridge patched (see `BRIDGE_EDITS`), everything else (the page, its MCP) upstream.
 * With `still`, it is the door of the editor that renders `get_screenshot` (see `editorShot`): its page gets that
 * document instead of the real one, and nothing it sends back (its selection, a sync) ever reaches the editor.
 */
export function designDoor(bundle: string, upstream: number, fonts = join(dirname(bundle), 'jarvis-fonts'), still?: { document: () => unknown }): http.Server {
  const roots: [string, string][] = [['/canvaskit/', normalize(join(bundle, 'canvaskit'))], ['/jarvis-fonts/', normalize(fonts)]]
  const door = http.createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://door').pathname)
    const served = roots.find(([prefix]) => path.startsWith(prefix))
    if (served) {
      const [prefix, root] = served
      const file = normalize(join(root, path.slice(prefix.length)))
      if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404).end()
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
      return void createReadStream(file).pipe(res)
    }
    if (still && req.method === 'GET' && path === '/api/mcp/document') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      return void res.end(JSON.stringify(still.document()))
    }
    if (still && req.method !== 'GET' && req.method !== 'HEAD') {
      req.resume()
      res.writeHead(200, { 'content-type': 'application/json' })
      return void res.end('{"ok":true}')
    }
    if (req.method === 'GET' && BRIDGE.test(path)) {
      // Asked whole and plain (no cache validation, no compression), so there is always a text to patch.
      const headers = { ...req.headers }
      for (const h of ['accept-encoding', 'if-none-match', 'if-modified-since']) delete headers[h]
      const up = http.request({ host: '127.0.0.1', port: upstream, path: req.url, method: 'GET', headers }, (r) => {
        const chunks: Buffer[] = []
        r.on('data', (c: Buffer) => chunks.push(c))
        r.on('end', () => {
          const source = Buffer.concat(chunks).toString('utf8')
          const patched = r.statusCode === 200 ? patchBridge(source) : null
          if (r.statusCode === 200 && patched === null) console.warn('[design] the editor text bridge changed: served unpatched, font weights stay as OpenPencil draws them')
          res.writeHead(r.statusCode ?? 502, { 'content-type': 'text/javascript', 'cache-control': 'no-store' })
          res.end(patched ?? source)
        })
      })
      up.on('error', () => res.headersSent || res.writeHead(502).end())
      return void up.end()
    }
    const up = http.request({ host: '127.0.0.1', port: upstream, path: req.url, method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers)
      r.pipe(res)
    })
    up.on('error', () => res.headersSent || res.writeHead(502).end())
    req.pipe(up)
  })
  // A live link (a socket the editor opens): passed through as it is.
  door.on('upgrade', (req, socket, head) => {
    if (still) return void socket.destroy()
    const up = net.connect(upstream, '127.0.0.1', () => {
      up.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`)
      up.write(head)
      socket.pipe(up).pipe(socket)
    })
    up.on('error', () => socket.destroy())
    socket.on('error', () => up.destroy())
  })
  return door
}

/** The project's design file, made empty the first time: the editor won't start on a file that isn't there. */
export const designFile = (project: string): string => {
  const dir = join(project, '.jarvis', 'design')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'design.op')
  if (!existsSync(file)) writeFileSync(file, `${JSON.stringify({ version: '0.8.5', name: basename(project), children: [] }, null, 2)}\n`)
  return file
}

/** What `.jarvis/design/` holds, for the Design page: its files, and those one folder down. */
export function designFiles(project: string): string[] {
  const dir = join(project, '.jarvis', 'design')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? readdirSync(join(dir, e.name), { withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${e.name}/${f.name}`) : e.isFile() ? [e.name] : [],
  )
}

type Running = { file: string; url: string; mcp: string; bundle: string; upstream: number; child: ChildProcess; door: http.Server; still?: Still }
let running: Running | null = null
// Jarvis gone without its quit (killed, a dev reload): the editor goes with it, never left running alone.
process.once('exit', () => stopDesign())

/** One start at a time: two asks at once (a page mounting twice, a session's first call) share the same editor. */
let starting: Promise<unknown> = Promise.resolve()

/** The editor on the project's design file: its address for the panel, its MCP for the sessions. */
export function openDesign(project: string, data: string): Promise<{ url: string; mcp: string } | { missing: true } | { failed: true }> {
  const next = starting.then(() => startDesign(project, data))
  starting = next.catch(() => undefined)
  return next
}

async function startDesign(project: string, data: string): Promise<{ url: string; mcp: string } | { missing: true } | { failed: true }> {
  const tool = findDesignTool(data)
  if (!tool) return { missing: true }
  const file = designFile(project)
  if (running?.file === file && running.child.exitCode === null) return { url: running.url, mcp: running.mcp }
  stopDesign()
  const upstream = await freePort()
  const child = spawn(tool.bin, ['--serve-web', String(upstream), file], { env: { ...process.env, OPENPENCIL_WEB_BUNDLE_DIR: tool.bundle }, stdio: 'ignore' })
  const door = designDoor(tool.bundle, upstream)
  const port = await freePort()
  await new Promise<void>((done) => door.listen(port, '127.0.0.1', done))
  // The editor answers once its server is up: the panel never opens on a refused address.
  for (let i = 0; i < 50 && child.exitCode === null; i++) {
    const up = await new Promise<boolean>((done) => {
      const r = http.get({ host: '127.0.0.1', port: upstream, path: '/' }, (res) => {
        res.resume()
        done(true)
      })
      r.on('error', () => done(false))
    })
    if (up) break
    await new Promise((r) => setTimeout(r, 100))
  }
  // It stopped before answering (a file it can't read): said, never a blank page.
  if (child.exitCode !== null) {
    door.close()
    return { failed: true }
  }
  running = { file, url: `http://127.0.0.1:${port}/`, mcp: `http://127.0.0.1:${upstream}/mcp`, bundle: tool.bundle, upstream, child, door }
  child.on('exit', () => {
    if (running?.child === child) stopDesign()
  })
  return { url: running.url, mcp: running.mcp }
}

/** The editor stopped, and its door closed. */
export function stopDesign(): void {
  if (!running) return
  const r = running
  running = null
  r.door.close()
  r.still?.door.close()
  if (r.child.exitCode === null) r.child.kill()
}

/**
 * `get_screenshot` as the person sees it. The design tool's own is drawn by its server, a renderer apart from the
 * editor's, out of the door's reach: no weights patch (2026-11-09: 300 drawn as 400, 600 as 800), so a session checked
 * its boards on an image the person never sees. The relay answers it itself (`startDesignRelay`'s `render`): a second
 * editor, out of sight, behind its own `still` door, opens the document with the asked node moved to a fixed spot of
 * its page, and Jarvis captures that spot. A page's viewport can't be set from outside (`set_viewport` moves the
 * server's, never a page's), so the document moves instead — only in that page: the person's panel never moves.
 */

/** Where the editor shows the document's origin at 100 %: right of its layers panel, under its top bar. */
const ORIGIN = { x: 240, y: 40 }
/** Where the node is put, in the document: clear of the floating tools on the left and of the prompt bar below. */
const AT = { x: 80, y: 20 }
const MARGIN = { right: 60, bottom: 140 }
const MIN = { width: 1000, height: 800 }
/** The longest side of the image, in pixels: twice the node for crisp text, less for a big board. */
const LONGEST = 4000

export type Box = { x: number; y: number; width: number; height: number }
type Layout = { id?: string; x?: number; y?: number; width?: number; height?: number; children?: Layout[] }
/** The hidden editor's page size (CSS pixels), its zoom, and the node's place in it (window pixels). */
export type ShotFrame = { view: { width: number; height: number }; zoom: number; crop: Box }
/** Renders the page at `url` in `frame` once `ready()`, and returns the crop as a PNG (main/designShot.ts). */
export type Render = (url: string, frame: ShotFrame, ready: () => boolean) => Promise<Buffer>

/** A node's box on the active page, from `snapshot_layout`'s tree (absolute boxes); "root" is all its top nodes. */
export function boxOf(layout: Layout[], nodeId: string): Box | null {
  const box = (n: Layout): Box => ({ x: n.x ?? 0, y: n.y ?? 0, width: n.width ?? 0, height: n.height ?? 0 })
  if (nodeId === 'root') {
    if (!layout.length) return null
    const boxes = layout.map(box)
    const x = Math.min(...boxes.map((b) => b.x))
    const y = Math.min(...boxes.map((b) => b.y))
    return { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) - x, height: Math.max(...boxes.map((b) => b.y + b.height)) - y }
  }
  for (const n of layout) {
    if (n.id === nodeId) return box(n)
    const inner = boxOf(n.children ?? [], nodeId)
    if (inner) return inner
  }
  return null
}

/** The editor's document (as `/api/mcp/document` gives it) with its active page moved so that `box` lands at `AT`. */
export function placed(response: unknown, box: Box): unknown {
  const r = structuredClone(response) as { document?: { pages?: { children?: Layout[] }[]; children?: Layout[] }; activePageIndex?: number }
  const doc = r.document
  const top = doc?.pages?.length ? doc.pages[r.activePageIndex ?? 0]?.children : doc?.children
  for (const n of top ?? []) {
    n.x = (n.x ?? 0) + AT.x - box.x
    n.y = (n.y ?? 0) + AT.y - box.y
  }
  return r
}

/** The hidden editor's frame for a box. */
export function shotFrame(box: Box): ShotFrame {
  const width = Math.max(1, Math.ceil(box.width))
  const height = Math.max(1, Math.ceil(box.height))
  const zoom = Math.max(0.25, Math.min(2, LONGEST / Math.max(width, height)))
  const view = { width: Math.max(MIN.width, ORIGIN.x + AT.x + width + MARGIN.right), height: Math.max(MIN.height, ORIGIN.y + AT.y + height + MARGIN.bottom) }
  const crop = { x: Math.floor((ORIGIN.x + AT.x) * zoom), y: Math.floor((ORIGIN.y + AT.y) * zoom), width: Math.ceil(width * zoom), height: Math.ceil(height * zoom) }
  return { view, zoom, crop }
}

/** A JSON-RPC answer's result, sent as JSON or as server-sent events. */
function rpcResult(raw: string): { content?: { type: string; text?: string }[]; isError?: boolean } | null {
  for (const part of [raw, ...raw.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5))]) {
    try {
      const m = JSON.parse(part)
      if (m?.result) return m.result
    } catch {
      // not this part
    }
  }
  return null
}

async function callTool(mcp: string, session: string | undefined, name: string, args: Record<string, unknown>): Promise<string> {
  const raw = await fetch(mcp, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(session && { 'mcp-session-id': session }) },
    body: JSON.stringify({ jsonrpc: '2.0', id: `jarvis-shot-${Date.now()}`, method: 'tools/call', params: { name, arguments: args } }),
  }).then((r) => r.text())
  const result = rpcResult(raw)
  const text = result?.content?.find((c) => c.type === 'text')?.text
  if (!result || result.isError || text === undefined) throw new Error(`${name} failed: ${text ?? raw.slice(0, 200)}`)
  return text
}

type Still = { door: http.Server; url: string; document: unknown; served: number }

async function openStill(r: Running): Promise<Still> {
  const still: Still = { door: http.createServer(), url: '', document: null, served: 0 }
  still.door = designDoor(r.bundle, r.upstream, undefined, {
    document: () => {
      still.served++
      return still.document
    },
  })
  const port = await freePort()
  await new Promise<void>((done) => still.door.listen(port, '127.0.0.1', done))
  still.url = `http://127.0.0.1:${port}/`
  return still
}

/** One shot at a time: they share the hidden editor. */
let shooting: Promise<unknown> = Promise.resolve()

/** A node (or "root") of the active page rendered by the editor, as a PNG, with its box. */
export function editorShot(nodeId: string, session: string | undefined, render: Render): Promise<{ png: Buffer; box: Box }> {
  const next = shooting.then(async () => {
    const r = running
    if (!r) throw new Error('the editor is not running')
    const layout = (JSON.parse(await callTool(r.mcp, session, 'snapshot_layout', { maxDepth: 64 })) as { layout?: Layout[] }).layout ?? []
    const box = boxOf(layout, nodeId)
    if (!box) throw new Error(`node ${nodeId} is not on the active page`)
    if (box.width < 1 || box.height < 1) throw new Error(`node ${nodeId} has no size`)
    const doc: unknown = await fetch(`http://127.0.0.1:${r.upstream}/api/mcp/document`).then((x) => x.json())
    if (!r.still) r.still = await openStill(r)
    r.still.document = placed(doc, box)
    r.still.served = 0
    const still = r.still
    return { png: await render(still.url, shotFrame(box), () => still.served > 0), box }
  })
  shooting = next.catch(() => undefined)
  return next
}

/** The `get_screenshot` call a JSON-RPC body is, if it is one (alone, not in a batch). */
export function screenshotCall(body: string): { id: unknown; nodeId: string } | null {
  try {
    const m = JSON.parse(body)
    const nodeId = m?.params?.arguments?.nodeId
    return m?.method === 'tools/call' && m.params?.name === 'get_screenshot' && typeof nodeId === 'string' && nodeId ? { id: m.id, nodeId } : null
  } catch {
    return null
  }
}

/** The answer to `get_screenshot` from the editor's render. */
export function shotAnswer(id: unknown, nodeId: string, png: Buffer, box: Box): string {
  const about = { nodeId, format: 'png', renderedBy: 'editor', width: box.width, height: box.height }
  return JSON.stringify({ jsonrpc: '2.0', id, result: { content: [{ type: 'image', data: png.toString('base64'), mimeType: 'image/png' }, { type: 'text', text: JSON.stringify(about) }] } })
}

/** A tool answer (JSON or server-sent events) with one more text at the end of its content, when it has an image. */
export function withNote(raw: string, note: string): string {
  const add = (json: string): string => {
    try {
      const m = JSON.parse(json)
      if (!Array.isArray(m?.result?.content) || !m.result.content.some((c: { type?: string }) => c?.type === 'image')) return json
      m.result.content.push({ type: 'text', text: note })
      return JSON.stringify(m)
    } catch {
      return json
    }
  }
  if (raw.trimStart().startsWith('{')) return add(raw)
  return raw
    .split('\n')
    .map((l) => (l.startsWith('data:') ? `data: ${add(l.slice(5).trim())}` : l))
    .join('\n')
}

/**
 * The design tool's MCP, for every session (Theo, 2026-11-05: « il faut que notre session Claude puisse avoir le MCP
 * d'OpenPencil référencé »): one fixed address per session in its MCP config, `/d/<token>/mcp`, the token naming its
 * project. The editor's own port changes at each start and it may not be running: the first call starts it on the
 * project's design file — and shows it in the panel, so the person sees the session draw —, then every call passes.
 */
let relay: { port: number; data: string } | null = null

const tokenOf = (project: string): string => Buffer.from(JSON.stringify({ project })).toString('base64url')
const projectOf = (token: string): string | null => {
  try {
    const d = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'))
    return typeof d?.project === 'string' && d.project ? d.project : null
  } catch {
    return null
  }
}

/** The design tool's calls that only read: every other one may change the document. */
const READS = /^(get_|list_|read_|find_|count_|search_|export_|lint_|batch_get$|conversion_status$|open_document$|save_|ToolSearch$|debug_)/

/** Whether a JSON-RPC body (one message or a batch) calls a tool that may change the document. */
export function changesDocument(body: string): boolean {
  try {
    const msg: unknown = JSON.parse(body)
    return (Array.isArray(msg) ? msg : [msg]).some((m) => m?.method === 'tools/call' && typeof m.params?.name === 'string' && !READS.test(m.params.name))
  } catch {
    return false
  }
}

/**
 * The document written to the project's file (Theo, 2026-11-06: « il faut absolument qu'il save »): the design tool's
 * server works on a document in memory and writes it only when told (`save_document`) — a session's variables, said
 * « wrote », were lost at the editor's next start. Told in the same MCP session as the call it follows.
 */
async function saveDocument(mcp: string, file: string, session: string | undefined): Promise<void> {
  await fetch(mcp, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(session && { 'mcp-session-id': session }) },
    body: JSON.stringify({ jsonrpc: '2.0', id: `jarvis-save-${Date.now()}`, method: 'tools/call', params: { name: 'save_document', arguments: { filePath: file } } }),
  })
    .then((r) => r.text())
    .catch(() => undefined)
}

/**
 * The MCP sessions already shown the panel: the panel opens on a session's first call that changes the document, once,
 * so later calls don't pull it back in front. Never on the editor starting or switching files: every session connects
 * to this MCP at its start, drawing or not, and that first contact starts the editor — a session asked to restart the
 * site opened the design tab (Theo, 2026-11-10); before that, a session drawing in the file the editor already had open
 * drew unseen (2026-11-08).
 */
const shown = new Set<string>()

export async function startDesignRelay(data: string, show: (url: string, project: string) => void, render?: Render): Promise<void> {
  if (relay || !findDesignTool(data)) return
  const server = http.createServer((req, res) => {
    const m = /^\/d\/([A-Za-z0-9_-]+)(\/.*)?$/.exec(req.url ?? '')
    const project = m ? projectOf(m[1]) : null
    if (!m || !project) return void res.writeHead(404).end()
    // Read whole first: a call that changes the document is followed by its saving.
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      const body = Buffer.concat(chunks)
      void openDesign(project, data).then((at) => {
        if (!('url' in at)) return void res.writeHead(503).end('the design tool is not installed')
        const asked = req.headers['mcp-session-id'] as string | undefined
        const changes = req.method === 'POST' && changesDocument(body.toString('utf8'))
        if (changes && asked && !shown.has(asked)) show(at.url, project)
        if (changes && asked) shown.add(asked)
        const file = running?.file
        const up = new URL(at.mcp)
        // `note`: the answer is read whole and that text added to it.
        const forward = (note?: string): void => {
          const out = http.request({ host: up.hostname, port: up.port, path: up.pathname + (m[2]?.replace(/^\/mcp/, '') ?? ''), method: req.method, headers: { ...req.headers, host: up.host } }, (r) => {
            const session = (r.headers['mcp-session-id'] as string | undefined) ?? (req.headers['mcp-session-id'] as string | undefined)
            if (file && changes) r.on('end', () => void saveDocument(at.mcp, file, session))
            if (!note) {
              res.writeHead(r.statusCode ?? 502, r.headers)
              return void r.pipe(res)
            }
            const got: Buffer[] = []
            r.on('data', (c: Buffer) => got.push(c))
            r.on('end', () => {
              const headers = { ...r.headers }
              delete headers['content-length']
              res.writeHead(r.statusCode ?? 502, headers)
              res.end(withNote(Buffer.concat(got).toString('utf8'), note))
            })
          })
          out.on('error', () => res.headersSent || res.writeHead(502).end())
          out.end(body)
        }
        const shot = render && req.method === 'POST' ? screenshotCall(body.toString('utf8')) : null
        if (!shot) return forward()
        editorShot(shot.nodeId, asked, render!).then(
          ({ png, box }) => {
            res.writeHead(200, { 'content-type': 'application/json', ...(asked && { 'mcp-session-id': asked }) })
            res.end(shotAnswer(shot.id, shot.nodeId, png, box))
          },
          (e: unknown) => {
            console.warn('[design] get_screenshot from the editor failed, the server renders it:', e)
            forward(
              `Jarvis note: this image is OpenPencil's server render, not the editor's (the editor render failed: ${e instanceof Error ? e.message : String(e)}). ` +
                'It may differ from what the person sees: font weights in particular (300 drawn as 400, 600 as 800).',
            )
          },
        )
      })
    })
  })
  const port = await freePort()
  await new Promise<void>((done) => server.listen(port, '127.0.0.1', done))
  relay = { port, data }
}

/** The session's `jarvis-design` server (an HTTP MCP), or nothing when the tool isn't there. */
export function designServer(project: string): Record<string, unknown> {
  if (!relay || !project) return {}
  return { 'jarvis-design': { type: 'http', url: `http://127.0.0.1:${relay.port}/d/${tokenOf(project)}/mcp` } }
}
