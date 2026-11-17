#!/usr/bin/env node
// Run, never read. Captures the app's development gallery, entry by entry, as the thumbnails `canvas.json` declares.
//
//   node <the design skill's folder>/gallery.mjs capture <project> [--entry <id>] [--device <udid>] [--no-build]
//
// Reads `.jarvis/design/canvas.json`: its `gallery` (how the app's gallery is built and opened) and every frame that
// names an `entry`. Builds the gallery (`gallery.build`, from the project's root), then, on an iOS simulator of its
// own, created for the run and deleted after, never one already there: installs `gallery.app`, and for each frame
// opens its entry alone (`JARVIS_GALLERY=<entry>` in the app's environment), in the frame's `mode` (`light` unless
// `dark`), and writes its screenshot to the frame's `file`, 780 px wide. `--entry` captures one; `--device` uses a
// simulator Jarvis made, left as found. Exits 1 on the first entry that fails, saying which.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? null : args[i + 1]
}
const [command, root] = args.filter((a, i) => !a.startsWith('--') && !['--entry', '--device', '--wait'].includes(args[i - 1]))
if (command !== 'capture' || !root) {
  console.error('usage: node gallery.mjs capture <project> [--entry <id>] [--device <udid>] [--no-build]')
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
const frames = (canvas.sections ?? [])
  .flatMap((s) => s.frames ?? [])
  .filter((f) => typeof f === 'object' && f.entry && f.file && (!only || f.entry === only))
if (frames.length === 0) fail(only ? `no frame names the entry ${only}` : 'no frame names an `entry`')
// Seconds an entry is given to open and settle before its screenshot.
const wait = Number(flag('wait') ?? 4)

const run = (cmd, a, opts = {}) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts })
const simctl = (...a) => run('xcrun', ['simctl', ...a])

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
const cleanup = () => {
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
  for (const f of frames) {
    const mode = f.mode === 'dark' ? 'dark' : 'light'
    const out = join(design, f.file)
    if (!out.startsWith(design + '/')) {
      failed = `${f.entry}: its file leaves .jarvis/design/`
      break
    }
    try {
      simctl('ui', device, 'appearance', mode)
      run('xcrun', ['simctl', 'launch', '--terminate-running-process', device, gallery.bundle], { env: { ...process.env, SIMCTL_CHILD_JARVIS_GALLERY: f.entry } })
      execFileSync('sleep', [String(wait)])
      mkdirSync(dirname(out), { recursive: true })
      simctl('io', device, 'screenshot', '--type=png', out)
      run('sips', ['--resampleWidth', '780', out])
      console.log(`✓ ${f.entry} (${mode}) → ${f.file}`)
    } catch (e) {
      failed = `${f.entry}: ${String(e.stderr || e.message).trim().split('\n')[0]}`
      rmSync(out, { force: true })
      break
    }
  }
  simctl('terminate', device, gallery.bundle)
  if (!own) simctl('status_bar', device, 'clear')
} catch (e) {
  failed ??= String(e.stderr || e.message).trim().split('\n')[0]
} finally {
  cleanup()
}
if (failed) fail(failed)
console.log(`✓ ${frames.length} entr${frames.length > 1 ? 'ies' : 'y'} captured`)
