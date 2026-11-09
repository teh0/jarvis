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
 */
export function designDoor(bundle: string, upstream: number, fonts = join(dirname(bundle), 'jarvis-fonts')): http.Server {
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

type Running = { file: string; url: string; mcp: string; child: ChildProcess; door: http.Server }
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
  running = { file, url: `http://127.0.0.1:${port}/`, mcp: `http://127.0.0.1:${upstream}/mcp`, child, door }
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
  if (r.child.exitCode === null) r.child.kill()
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
 * The MCP sessions already shown the panel. The editor switching files was the only cue: a session drawing in the file
 * the editor already had open drew unseen (aso-trendy, 2026-11-08: its structure map, the design tab never opened).
 * Now a session's first change shows it too — once, so later calls don't pull the panel back in front.
 */
const shown = new Set<string>()

export async function startDesignRelay(data: string, show: (url: string, project: string) => void): Promise<void> {
  if (relay || !findDesignTool(data)) return
  const server = http.createServer((req, res) => {
    const m = /^\/d\/([A-Za-z0-9_-]+)(\/.*)?$/.exec(req.url ?? '')
    const project = m ? projectOf(m[1]) : null
    if (!m || !project) return void res.writeHead(404).end()
    const before = running?.file
    // Read whole first: a call that changes the document is followed by its saving.
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      const body = Buffer.concat(chunks)
      void openDesign(project, data).then((at) => {
        if (!('url' in at)) return void res.writeHead(503).end('the design tool is not installed')
        const asked = req.headers['mcp-session-id'] as string | undefined
        const changes = req.method === 'POST' && changesDocument(body.toString('utf8'))
        if (running?.file !== before || (changes && asked && !shown.has(asked))) show(at.url, project)
        if (changes && asked) shown.add(asked)
        const file = running?.file
        const up = new URL(at.mcp)
        const out = http.request({ host: up.hostname, port: up.port, path: up.pathname + (m[2]?.replace(/^\/mcp/, '') ?? ''), method: req.method, headers: { ...req.headers, host: up.host } }, (r) => {
          res.writeHead(r.statusCode ?? 502, r.headers)
          r.pipe(res)
          const session = (r.headers['mcp-session-id'] as string | undefined) ?? (req.headers['mcp-session-id'] as string | undefined)
          if (file && changes) r.on('end', () => void saveDocument(at.mcp, file, session))
        })
        out.on('error', () => res.headersSent || res.writeHead(502).end())
        out.end(body)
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
