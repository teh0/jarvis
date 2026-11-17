import { execFile, spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { readManifest } from '../shared/canvas.js'
import { isEntry, modeOf, parseGalleryList, type GalleryConfig, type GalleryList, type GalleryMode, type GalleryStatus } from '../shared/designGallery.js'
import { iosStream, startDevice } from './devices.js'

/**
 * The app's development gallery, opened from the Design page (docs/design/canvas.md, « The app's gallery »): a click on
 * an entry builds the debug app when its code changed since the last build (`gallery.build`), installs it on the
 * simulator Jarvis's panel streams — the Simulateur's own, started as its button starts it, never a second one —,
 * has it write its list of entries once per build (`JARVIS_GALLERY_LIST=<file>`: the Design page draws the design
 * system and the screens from it), opens the entry there (`JARVIS_GALLERY=<id>`) in the frame's appearance, and shows
 * the panel. « Compiler » does the same without opening an entry. The captures run
 * `gallery.mjs`, which makes and deletes a simulator of its own. One build at a time per project: a project's jobs
 * run one after the other, and a click made while one builds opens after it, the latest click winning. Where it is,
 * and why it failed, is told to the screen as it goes (`GalleryStatus`).
 */

const run = promisify(execFile)

type Options = {
  /** Jarvis's data folder: the stamps of the last builds, the logs */
  data: string
  /** what the screen is told */
  tell: (s: GalleryStatus) => void
  /** the device shown in the panel */
  show: (url: string, project: string) => void
  /** gallery.mjs, in the design skill's folder; null without the plugin */
  script: () => string | null
}
let options: Options | null = null
export const initDesignGallery = (o: Options): void => {
  options = o
}

// ——— The pure parts ———

/**
 * What the app's build depends on, by content: the command, the commit, and each file git sees changed, new or gone
 * (not ignored) with what it holds — the design folder aside, a capture or a note never asks for a build. By content,
 * not by date: a build rewrites files of its own (CocoaPods its project file) without changing them.
 */
export function sourceStamp(command: string, head: string, changes: { path: string; hash: string }[]): string {
  const code = changes.filter((c) => !c.path.startsWith('.jarvis/')).sort((a, b) => a.path.localeCompare(b.path))
  return createHash('sha1')
    .update([command, head, ...code.map((c) => `${c.path}\t${c.hash}`)].join('\n'))
    .digest('hex')
    .slice(0, 16)
}

/** A build when the app isn't there, its sources unknown, or changed since the build that made it. */
export const needsBuild = (appThere: boolean, last: string | undefined, now: string | null): boolean => !appThere || !now || last !== now

/** The `xcrun` calls that put an entry on the device: install, appearance, launch with the entry in its environment. */
export const simctl = {
  install: (device: string, app: string): string[] => ['simctl', 'install', device, app],
  appearance: (device: string, mode: GalleryMode): string[] => ['simctl', 'ui', device, 'appearance', mode],
  launch: (device: string, bundle: string, entry: string): { args: string[]; env: Record<string, string> } => ({
    args: ['simctl', 'launch', '--terminate-running-process', device, bundle],
    env: { SIMCTL_CHILD_JARVIS_GALLERY: entry },
  }),
  /** The app launched to write its list of entries to `file` (a path on the Mac: a simulator's app writes there), then quit. */
  list: (device: string, bundle: string, file: string): { args: string[]; env: Record<string, string> } => ({
    args: ['simctl', 'launch', '--terminate-running-process', device, bundle],
    env: { SIMCTL_CHILD_JARVIS_GALLERY_LIST: file },
  }),
}

/** gallery.mjs's arguments: the build already done by Jarvis, one entry or every one, the list it reads handed back. */
export const captureArgs = (script: string, project: string, entry?: string, listOut?: string): string[] => [
  script,
  'capture',
  project,
  '--no-build',
  ...(entry ? ['--entry', entry] : []),
  ...(listOut ? ['--list-out', listOut] : []),
]

/** The list is the last build's: a build since, or none listed, asks for it again. */
export const needsList = (stored: { stamp?: string } | null, build: string | undefined): boolean => !stored || !build || stored.stamp !== build

/** The last `n` lines a tool wrote that say something. */
export const tailOf = (text: string, n: number): string[] =>
  text
    .split(/\r?\n/)
    .map((l) => l.replace(/\x1b\[[0-9;]*m/g, '').trimEnd())
    .filter((l) => l.trim())
    .slice(-n)

/**
 * What a failed run's log says of why: its lines that name an error, the first ones (the cause comes before what it
 * breaks), then its last line; only its last lines when none names one.
 */
export function failureLines(text: string, n: number): string[] {
  const lines = tailOf(text, Number.MAX_SAFE_INTEGER)
  const errors = [...new Set(lines.filter((l) => /\berror\b|\bfailed\b|^✗/i.test(l)).map((l) => l.trim()))]
  if (errors.length === 0) return lines.slice(-n)
  const last = lines.at(-1)!.trim()
  return [...errors.filter((l) => l !== last).slice(0, n - 1), last]
}

// ——— The project's facts ———

/** `canvas.json`'s gallery, or why it can't be opened. */
function configOf(project: string): GalleryConfig | null {
  try {
    const read = readManifest(readFileSync(join(project, '.jarvis', 'design', 'canvas.json'), 'utf8'))
    return 'error' in read ? null : read.gallery
  } catch {
    return null
  }
}

/** The stamp of the project's sources now; null outside git, where every open builds. */
async function stampNow(project: string, command: string): Promise<string | null> {
  const git = async (args: string[], input?: string): Promise<string> => {
    const o = { cwd: project, maxBuffer: 32 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }
    if (input === undefined) return (await run('git', args, o)).stdout
    return new Promise((done, fail) => {
      const child = execFile('git', args, o, (e, out) => (e ? fail(e) : done(String(out))))
      child.stdin?.end(input)
    })
  }
  try {
    const head = (await git(['rev-parse', 'HEAD']).catch(() => '')).trim()
    const changed = (await git(['status', '--porcelain', '-z', '-uall']))
      .split('\0')
      .flatMap((e, i, all) => (e.length > 3 && !/^[RC]/.test(all[i - 1] ?? '') ? [e.slice(3)] : []))
    const present = changed.filter((p) => existsSync(join(project, p)))
    const hashes = present.length ? (await git(['hash-object', '--stdin-paths'], present.join('\n') + '\n')).trim().split('\n') : []
    const of = new Map(present.map((p, i) => [p, hashes[i] ?? '']))
    return sourceStamp(command, head, changed.map((path) => ({ path, hash: of.get(path) ?? 'gone' })))
  } catch {
    return null
  }
}

const key = (project: string): string => createHash('sha1').update(project).digest('hex').slice(0, 12)
const folder = (): string => {
  const dir = join(options!.data, 'design-gallery')
  mkdirSync(dir, { recursive: true })
  return dir
}
const logOf = (project: string): string => join(folder(), `${key(project)}.log`)
const listFile = (project: string): string => join(folder(), `${key(project)}.list.json`)
const stampFile = (project: string): string => join(folder(), `${key(project)}.stamp`)
const lastStamp = (project: string): string | undefined => {
  try {
    return readFileSync(stampFile(project), 'utf8').trim() || undefined
  } catch {
    return undefined
  }
}

/** The list as stored, `{ stamp, entries }`: the build it came from and what the app wrote. */
function storedList(project: string): { stamp?: string; text: string } | null {
  try {
    const text = readFileSync(listFile(project), 'utf8')
    const stamp = (JSON.parse(text) as { stamp?: unknown }).stamp
    return { stamp: typeof stamp === 'string' ? stamp : undefined, text }
  } catch {
    return null
  }
}

/** The entries the app listed at its last build, for the Design page; null before any (or without Jarvis's data). */
export function readGalleryList(project: string): GalleryList | null {
  if (!options) return null
  const s = storedList(project)
  const read = s && parseGalleryList(s.text)
  return read && !('error' in read) ? read : null
}

/** A list the app wrote kept for the project, with the build it came from; false when it doesn't read. */
function keepList(project: string, file: string): number | false {
  try {
    const text = readFileSync(file, 'utf8')
    const read = parseGalleryList(text)
    if ('error' in read) return false
    const raw = JSON.parse(text) as unknown
    writeFileSync(listFile(project), JSON.stringify({ stamp: lastStamp(project), entries: Array.isArray(raw) ? raw : (raw as { entries: unknown }).entries }))
    return read.entries.length
  } catch {
    return false
  } finally {
    rmSync(file, { force: true })
  }
}

// ——— The jobs ———

const statuses = new Map<string, GalleryStatus>()
/** Where a project's gallery is, for a screen that opens after it started. */
export const galleryStatus = (project: string): GalleryStatus | null => statuses.get(project) ?? null

const jobs = new Map<string, Promise<void>>()
/** A project's jobs one after the other: never two builds of one app at once. */
function serial(project: string, job: () => Promise<void>): Promise<void> {
  const next = (jobs.get(project) ?? Promise.resolve()).then(job).catch(() => undefined)
  jobs.set(project, next)
  void next.then(() => jobs.get(project) === next && jobs.delete(project))
  return next
}

type Say = (s: Partial<GalleryStatus>) => void
const sayer = (project: string, base: Partial<GalleryStatus>): Say => {
  const since = Date.now()
  return (s) => {
    const status = { project, since, ...base, ...s } as GalleryStatus
    statuses.set(project, status)
    options?.tell(status)
  }
}

/** A long command run with its output kept in the log; its last lines told while it runs. */
function runLogged(command: string, args: string[], o: { cwd: string; env?: Record<string, string>; log: string; onLine: (tail: string[]) => void }): Promise<{ ok: boolean; tail: string[] }> {
  return new Promise((done) => {
    let recent = ''
    let told = 0
    const child = spawn(command, args, { cwd: o.cwd, env: { ...process.env, ...o.env }, stdio: ['ignore', 'pipe', 'pipe'] })
    const take = (b: Buffer): void => {
      const s = b.toString('utf8')
      appendFileSync(o.log, s)
      recent = (recent + s).slice(-16_000)
      if (Date.now() - told > 600) {
        told = Date.now()
        o.onLine(tailOf(recent, 1))
      }
    }
    child.stdout.on('data', take)
    child.stderr.on('data', take)
    child.on('error', (e) => {
      appendFileSync(o.log, `\n${e.message}\n`)
      done({ ok: false, tail: failureLines(`${recent}\n${e.message}`, 12) })
    })
    child.on('close', (code) => done({ ok: code === 0, tail: failureLines(recent, 12) }))
  })
}

/** The app built when its sources moved since the last build; false, and said, when the build fails. */
async function ensureBuilt(project: string, g: GalleryConfig, say: Say): Promise<boolean> {
  const now = await stampNow(project, g.build)
  if (!needsBuild(existsSync(join(project, g.app)), lastStamp(project), now)) return true
  const log = logOf(project)
  writeFileSync(log, `$ ${g.build}\n`)
  say({ phase: 'building', log, tail: [] })
  const r = await runLogged('/bin/sh', ['-c', g.build], { cwd: project, log, onLine: (tail) => say({ phase: 'building', log, tail }) })
  if (!r.ok || !existsSync(join(project, g.app))) {
    // What a failed build left behind is no build to open: the next open builds again, whatever the sources.
    rmSync(stampFile(project), { force: true })
    say({ phase: 'failed', error: 'build', log, tail: r.ok ? [...r.tail, `${g.app}: not found after the build`] : r.tail })
    return false
  }
  if (now) writeFileSync(stampFile(project), now)
  installed.delete(project)
  return true
}

/** The simulator the panel streams, booted; started as the Simulateur button starts it when there is none. */
async function panelDevice(): Promise<{ ok: true; url: string; device: string } | { ok: false; reason: string }> {
  const s = iosStream()
  if (s) {
    try {
      const { stdout } = await run('xcrun', ['simctl', 'list', 'devices', 'booted', '-j'])
      if (stdout.includes(`"${s.device}"`)) return { ok: true, ...s }
    } catch {
      // simctl didn't answer: start it again below
    }
  }
  return startDevice('ios', s?.device ?? '')
}

const LIST_WAIT_MS = 30_000

/**
 * The app launched in its list mode on the device: it writes its entries to a file of Jarvis's and quits. Kept for the
 * project with the build it came from; said when it never comes or doesn't read.
 */
async function listEntries(project: string, g: GalleryConfig, device: string, say: Say): Promise<number | false> {
  say({ phase: 'listing' })
  const file = join(folder(), `${key(project)}.list.new.json`)
  rmSync(file, { force: true })
  const l = simctl.list(device, g.bundle, file)
  try {
    await run('xcrun', l.args, { env: { ...process.env, ...l.env }, timeout: 60_000 })
  } catch (e) {
    say({ phase: 'failed', error: 'list', why: why(e) })
    return false
  }
  // Launched, it writes in a second or two: read once it parses whole.
  for (const end = Date.now() + LIST_WAIT_MS; Date.now() < end; await new Promise((r) => setTimeout(r, 250))) {
    if (!existsSync(file)) continue
    const read = parseGalleryList(readFileSync(file, 'utf8'))
    if ('error' in read) continue
    return keepList(project, file)
  }
  rmSync(file, { force: true })
  say({ phase: 'failed', error: 'list', why: `no list written in ${LIST_WAIT_MS / 1000} s` })
  return false
}

/** The build last installed on each project's device, so an entry opened again launches straight away. */
const installed = new Map<string, string>()
/** The latest entry asked per project: an older click still waiting gives way to it. */
const latest = new Map<string, object>()

const why = (e: unknown): string => String((e as { stderr?: string }).stderr || (e as Error).message || e).trim().split('\n').slice(-3).join(' ')

type Ready = { device: string; url: string; install: () => Promise<void> }

/**
 * The app on the panel's simulator, its code's latest build installed and its list of entries the build's: the simulator
 * started when there is none (and the panel shown when `show`), the app built when its sources moved, installed when
 * that build isn't on the device yet, listed once per build. Null when a step failed (said) or `still` says a newer
 * click took over.
 */
async function prepare(project: string, g: GalleryConfig, say: Say, o: { show: boolean; still: () => boolean }): Promise<Ready | null> {
  say({ phase: 'device' })
  const d = await panelDevice()
  if (!d.ok) return say({ phase: 'failed', error: 'device', why: d.reason }), null
  if (o.show) options!.show(d.url, project)
  if (!(await ensureBuilt(project, g, say)) || !o.still()) return null
  const app = join(project, g.app)
  const build = `${d.device}:${lastStamp(project) ?? statSync(app).mtimeMs}`
  const install = async (): Promise<void> => {
    say({ phase: 'installing' })
    await run('xcrun', simctl.install(d.device, app), { timeout: 120_000 })
    installed.set(project, build)
  }
  try {
    if (installed.get(project) !== build) await install()
  } catch (e) {
    return say({ phase: 'failed', error: 'install', why: why(e) }), null
  }
  if (needsList(storedList(project), lastStamp(project)) && (await listEntries(project, g, d.device, say)) === false) return null
  return { device: d.device, url: d.url, install }
}

/** The project's gallery config for a job, or the failure said. */
function configFor(project: string, say: Say): GalleryConfig | null {
  const g = configOf(project)
  if (!g) return say({ phase: 'failed', error: 'config' }), null
  if (g.platform !== 'ios') return say({ phase: 'failed', error: 'platform', platform: g.platform }), null
  return g
}

/** Opens an entry (or `/`, the whole gallery) live in the panel's simulator; where it is, told as it goes. */
export function openEntry(project: string, entry: string, mode: unknown): void {
  if (!options || !isEntry(entry)) return
  const ask = {}
  latest.set(project, ask)
  const look = modeOf(mode)
  void serial(project, async () => {
    if (latest.get(project) !== ask) return
    const say = sayer(project, { entry, mode: look })
    const g = configFor(project, say)
    const r = g && (await prepare(project, g, say, { show: true, still: () => latest.get(project) === ask }))
    if (!g || !r) return
    say({ phase: 'launching' })
    const launch = simctl.launch(r.device, g.bundle, entry)
    const open = (): Promise<unknown> => run('xcrun', launch.args, { env: { ...process.env, ...launch.env }, timeout: 60_000 })
    try {
      await run('xcrun', simctl.appearance(r.device, look), { timeout: 20_000 })
      // An app the person removed from the device since: installed again, once.
      await open().catch(async () => {
        await r.install()
        say({ phase: 'launching' })
        await open()
      })
    } catch (e) {
      return say({ phase: 'failed', error: 'launch', why: why(e) })
    }
    options!.show(r.url, project)
    say({ phase: 'ready' })
  })
}

/** « Compiler »: the app built when its code changed and its entries listed, nothing opened; the Design page reads the list. */
export function buildGallery(project: string): void {
  if (!options) return
  void serial(project, async () => {
    const say = sayer(project, {})
    const g = configFor(project, say)
    if (!g || !(await prepare(project, g, say, { show: false, still: () => true }))) return
    say({ phase: 'listed', count: readGalleryList(project)?.entries.length ?? 0 })
  })
}

/**
 * Takes the captures of every entry the app lists, or of one, in the background (gallery.mjs reads the list from the
 * app it installs on its own simulator, and hands it back: kept as the build's); the canvas reads them as they land.
 */
export function captureEntries(project: string, entry?: string): void {
  if (!options || (entry !== undefined && (!isEntry(entry) || entry === '/'))) return
  void serial(project, async () => {
    const say = sayer(project, { entry })
    const g = configFor(project, say)
    if (!g) return
    const script = options!.script()
    if (!script || !existsSync(script)) return say({ phase: 'failed', error: 'capture', why: 'gallery.mjs not found' })
    say({ phase: 'capturing' })
    if (!(await ensureBuilt(project, g, say))) return
    const log = logOf(project)
    appendFileSync(log, `\n$ gallery.mjs capture${entry ? ` --entry ${entry}` : ''}\n`)
    say({ phase: 'capturing', log, tail: [] })
    // Electron's own node runs the script: nothing to find on the machine.
    const listed = join(folder(), `${key(project)}.list.new.json`)
    const r = await runLogged(process.execPath, captureArgs(script, project, entry, listed), { cwd: project, env: { ELECTRON_RUN_AS_NODE: '1' }, log, onLine: (tail) => say({ phase: 'capturing', log, tail }) })
    if (existsSync(listed)) keepList(project, listed)
    say(r.ok ? { phase: 'captured', log } : { phase: 'failed', error: 'capture', log, tail: r.tail })
  })
}
