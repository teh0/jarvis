#!/usr/bin/env node
// Run, never read. Captures the app's development gallery, entry by entry, as the canvas's thumbnails.
//
//   node <the design skill's folder>/gallery.mjs capture <project> [--entry <id>] [--device <udid>] [--no-build] [--list-out <file>]
//
// Reads `.jarvis/design/canvas.json`'s `gallery` (how the app's gallery is built and opened). Builds the gallery
// (`gallery.build`, from the project's root), then, on an iOS simulator of its own, created for the run and deleted
// after, never one already there: installs `gallery.app`, launches it in its list mode (`JARVIS_GALLERY_LIST=<file>`:
// it writes its entries there and quits), and for each entry opens it alone (`JARVIS_GALLERY=<id>`), in its `mode`
// (`light` unless `dark`), and writes its screenshot to `.jarvis/design/<system|screens>/captures/`, 780 px wide.
// `--entry` captures one (both its modes); `--device` uses a simulator Jarvis made, left as found; `--list-out` copies
// the list the app wrote there. Exits 1 on the first entry that fails, saying which.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// An entry's id: `<components|screens>/<name>/<state>`, lowercase slugs (the name may hold folders).
const ENTRY = /^(components|screens)(\/[a-z0-9-]+){2,}$/
const CAPTURES = { components: 'system/captures', screens: 'screens/captures' }

/** Where an entry's capture lives in `.jarvis/design/`; the same as the app's (src/shared/designGallery.ts): a test keeps them equal. */
export const captureFile = (e) => `${CAPTURES[e.kind]}/${e.name.replace(/\//g, '-')}-${e.state}${e.mode === 'dark' ? '-dark' : ''}.png`

/** The entries of the list the app wrote, each with its parts and mode; null when it isn't a list. Unreadable entries are skipped. */
export function readList(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  const raw = Array.isArray(data) ? data : data?.entries
  if (!Array.isArray(raw)) return null
  return raw
    .filter((e) => typeof e?.id === 'string' && ENTRY.test(e.id))
    .map((e) => {
      const parts = e.id.split('/')
      return { id: e.id, kind: parts[0], name: parts.slice(1, -1).join('/'), state: parts.at(-1), mode: e.mode === 'dark' ? 'dark' : 'light' }
    })
}

function main() {
  const args = process.argv.slice(2)
  const valued = ['--entry', '--device', '--wait', '--list-out']
  const flag = (name) => {
    const i = args.indexOf(`--${name}`)
    return i === -1 ? null : args[i + 1]
  }
  const [command, root] = args.filter((a, i) => !a.startsWith('--') && !valued.includes(args[i - 1]))
  if (command !== 'capture' || !root) {
    console.error('usage: node gallery.mjs capture <project> [--entry <id>] [--device <udid>] [--no-build] [--list-out <file>]')
    process.exit(2)
  }
  const project = resolve(root)
  const design = join(project, '.jarvis', 'design')
  const fail = (why) => {
    console.error(`✗ ${why}`)
    process.exit(1)
  }

  let canvas
  try {
    canvas = JSON.parse(readFileSync(join(design, 'canvas.json'), 'utf8'))
  } catch (e) {
    fail(`.jarvis/design/canvas.json does not read: ${e.message}`)
  }
  const gallery = canvas.gallery
  if (!gallery?.build || !gallery?.app || !gallery?.bundle) fail('canvas.json has no `gallery` with `build`, `app` and `bundle`')
  if ((gallery.platform ?? 'ios') !== 'ios') fail(`a ${gallery.platform} gallery is not captured yet: iOS only`)
  const only = flag('entry')
  // Seconds an entry is given to open and settle before its screenshot.
  const wait = Number(flag('wait') ?? 4)

  const run = (cmd, a, opts = {}) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts })
  const simctl = (...a) => run('xcrun', ['simctl', ...a])
  const launch = (device, env) => run('xcrun', ['simctl', 'launch', '--terminate-running-process', device, gallery.bundle], { env: { ...process.env, ...env } })

  if (!args.includes('--no-build')) {
    console.log(`building: ${gallery.build}`)
    try {
      execFileSync('/bin/sh', ['-c', gallery.build], { cwd: project, stdio: ['ignore', 'ignore', 'inherit'] })
    } catch {
      fail(`the build failed: ${gallery.build}`)
    }
  }
  const app = join(project, gallery.app)
  if (!existsSync(app)) fail(`no app at ${gallery.app} after the build`)

  // A simulator of its own: the newest iOS runtime, a current iPhone, never one the person uses.
  let device = flag('device')
  const own = !device
  if (own) {
    const { runtimes } = JSON.parse(simctl('list', 'runtimes', '-j'))
    const runtime = runtimes.filter((r) => r.isAvailable && r.platform === 'iOS').at(-1)
    if (!runtime) fail('no iOS simulator runtime installed')
    const phones = runtime.supportedDeviceTypes.filter((t) => /^iPhone \d+$/.test(t.name)).sort((a, b) => parseInt(a.name.slice(7)) - parseInt(b.name.slice(7)))
    const type = phones.at(-1) ?? runtime.supportedDeviceTypes.find((t) => t.name.startsWith('iPhone'))
    device = simctl('create', `jarvis-gallery-${process.pid}`, type.identifier, runtime.identifier).trim()
    console.log(`simulator: ${type.name}, ${runtime.name} (${device}), deleted after`)
  }
  const scratch = mkdtempSync(join(tmpdir(), 'jarvis-gallery-'))
  const cleanup = () => {
    rmSync(scratch, { recursive: true, force: true })
    if (own) {
      try {
        simctl('delete', device)
      } catch {
        /* already gone */
      }
    }
  }
  process.on('SIGINT', () => {
    cleanup()
    process.exit(130)
  })

  let failed = null
  let done = 0
  try {
    if (own) {
      simctl('boot', device)
      simctl('bootstatus', device, '-b')
      // A new device shows its first-boot notices for a few seconds: they would land on the first captures.
      execFileSync('sleep', ['20'])
    }
    // The same status bar on every capture, whatever the time and network.
    simctl('status_bar', device, 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4')
    simctl('install', device, app)

    // The entries, as the app lists them: it writes them and quits, in a second or two.
    const listFile = join(scratch, 'list.json')
    launch(device, { SIMCTL_CHILD_JARVIS_GALLERY_LIST: listFile })
    let entries = null
    for (let i = 0; i < 60 && !entries; i++) {
      if (existsSync(listFile)) entries = readList(readFileSync(listFile, 'utf8'))
      if (!entries) execFileSync('sleep', ['0.5'])
    }
    if (!entries) throw new Error('the app wrote no list of entries: its gallery has no list mode (JARVIS_GALLERY_LIST)')
    if (flag('list-out')) copyFileSync(listFile, flag('list-out'))
    const todo = entries.filter((e) => !only || e.id === only)
    if (todo.length === 0) throw new Error(only ? `the app lists no entry ${only}` : 'the app lists no entry')
    console.log(`${entries.length} entr${entries.length > 1 ? 'ies' : 'y'} listed`)

    for (const e of todo) {
      const file = captureFile(e)
      const out = join(design, file)
      try {
        simctl('ui', device, 'appearance', e.mode)
        launch(device, { SIMCTL_CHILD_JARVIS_GALLERY: e.id })
        execFileSync('sleep', [String(wait)])
        mkdirSync(dirname(out), { recursive: true })
        simctl('io', device, 'screenshot', '--type=png', out)
        run('sips', ['--resampleWidth', '780', out])
        done++
        console.log(`✓ ${e.id} (${e.mode}) → ${file}`)
      } catch (err) {
        failed = `${e.id}: ${String(err.stderr || err.message).trim().split('\n')[0]}`
        rmSync(out, { force: true })
        break
      }
    }
    try {
      simctl('terminate', device, gallery.bundle)
    } catch {
      /* not running */
    }
    if (!own) simctl('status_bar', device, 'clear')
  } catch (e) {
    failed ??= String(e.stderr || e.message).trim().split('\n')[0]
  } finally {
    cleanup()
  }
  if (failed) fail(failed)
  console.log(`✓ ${done} entr${done > 1 ? 'ies' : 'y'} captured`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
