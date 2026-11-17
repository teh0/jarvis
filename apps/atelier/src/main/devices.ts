import { execFile, execFileSync, spawn } from 'node:child_process'

/**
 * The devices Jarvis shows in its tool area: an iOS simulator streamed by serve-sim, an Android
 * emulator by serve-emu. Jarvis starts one when the person asks for it (the Simulateur button), keeps
 * the ones it knows about, and stops them when it quits: a stream left behind keeps a simulator busy.
 * A session's `device` tool asks Jarvis for one too (mcp/server.mjs): one place starts them all.
 */

/** Pinned: serve-sim 0.1.47 removed `-d`, which its README still advertises. */
const IOS = 'serve-sim@0.1.47'
const ANDROID = 'serve-emu'

export type Started = { ok: true; url: string; device: string } | { ok: false; reason: string }

/** The address and the device a helper announces, as JSON on its last meaningful line. */
export function announced(out: string): { url: string; device: string } | null {
  for (const l of out.split('\n').reverse()) {
    const line = l.trim()
    if (!line.startsWith('{')) continue
    try {
      const x = JSON.parse(line) as { url?: string; device?: string }
      if (x.url) return { url: x.url, device: x.device ?? '' }
    } catch {
      /* a line that starts with a brace without being JSON */
    }
  }
  return null
}

type SimList = { devices: Record<string, { udid: string; name: string; state: string; isAvailable?: boolean }[]> }

/**
 * The simulator to start when none is named: none if one already runs (serve-sim takes it), else the
 * first iPhone of the newest iOS — by its identifier, since names repeat across runtimes.
 */
export function pickSimulator(list: SimList): string {
  const runtimes = Object.entries(list.devices).filter(([k]) => /iOS/i.test(k))
  if (runtimes.some(([, l]) => l.some((d) => d.state === 'Booted'))) return ''
  const version = (k: string): number[] => (/iOS-(\d+)-(\d+)/.exec(k)?.slice(1) ?? []).map(Number)
  runtimes.sort(([a], [b]) => {
    const [x, y] = [version(a), version(b)]
    return (y[0] ?? 0) - (x[0] ?? 0) || (y[1] ?? 0) - (x[1] ?? 0)
  })
  for (const [, l] of runtimes) {
    const phone = l.find((d) => d.isAvailable !== false && /^iPhone/.test(d.name))
    if (phone) return phone.udid
  }
  return ''
}

const simulatorToStart = (): string => {
  try {
    return pickSimulator(JSON.parse(execFileSync('xcrun', ['simctl', 'list', 'devices', 'available', '-j'], { encoding: 'utf8' })) as SimList)
  } catch {
    return ''
  }
}

/** The iOS devices Jarvis streams, the person's and the sessions' alike: all go through `startDevice`. */
const known = new Set<string>()
/** The last iOS stream started, the one the Simulateur panel shows: the app's gallery opens on it (designGallery.ts). */
let latest: { url: string; device: string } | null = null
export const iosStream = (): { url: string; device: string } | null => latest

/**
 * The helper's arguments. A second Jarvis (a test one, `ATELIER_DATA`) gives its own simulator (`ATELIER_SIMULATOR`)
 * and its own first port (`ATELIER_SIM_PORT`): serve-sim takes the booted simulator by default, and kills whatever
 * listens on the port it settles on — another Jarvis's stream.
 */
export function helperArgs(platform: 'ios' | 'android', target: string, port = ''): string[] {
  if (platform === 'android') return ['-y', ANDROID, '-d', ...(target ? [target] : [])]
  return ['-y', IOS, '--detach', '-q', ...(/^\d+$/.test(port) ? ['--port', port] : []), ...(target ? [target] : [])]
}

export function startDevice(platform: 'ios' | 'android', name = ''): Promise<Started> {
  // serve-sim streams the simulator that runs; with none, it boots the one it's given.
  const target = name || (platform === 'ios' ? process.env.ATELIER_SIMULATOR || simulatorToStart() : '')
  const args = helperArgs(platform, target, process.env.ATELIER_SIM_PORT)
  return new Promise((resolve) => {
    execFile('npx', args, { encoding: 'utf8', timeout: 180000 }, (err, stdout, stderr) => {
      const a = announced(String(stdout ?? ''))
      if (a) {
        if (platform === 'ios' && a.device) {
          known.add(a.device)
          latest = a
        }
        return resolve({ ok: true, ...a })
      }
      resolve({ ok: false, reason: String(stderr || err?.message || stdout || '').trim().slice(0, 400) })
    })
  })
}

/** On quit: the iOS streams Jarvis knows stop, each by its device, detached so they outlive it. */
export function stopDevices(): void {
  for (const d of known) spawn('npx', ['-y', IOS, '--kill', d], { detached: true, stdio: 'ignore' }).unref()
  known.clear()
  latest = null
}
